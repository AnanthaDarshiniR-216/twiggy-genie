// Server-only data access for Twiggy Genie. Every function takes the verified
// user id from the caller's session; nothing here trusts ids sent by the browser.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  calculateDeliveryFee,
  calculateEta,
  canCancel,
  cartFingerprint,
  cartTotals,
  isValidPrice,
  checkAllergenViolation,
  checkBudget,
  checkCartAgainstMenu,
  checkDietaryViolation,
  citySpellings,
  CONFIRMATION_TTL_SECONDS,
  deliveryOrigin,
  DIETS,
  normalizeAllergen,
  normalizeCity,
  orderStatusAt,
  revalidateOrder,
  sanitizeUntrustedText,
  statusHistory,
  validateConfirmation,
  type CartItem,
  type Diet,
  type LatLng,
  type OrderItem,
} from "./rules";

type Tables = Database["public"]["Tables"];
type RestaurantRow = Tables["restaurants"]["Row"];
type DishRow = Tables["dishes"]["Row"];
type OrderRow = Tables["orders"]["Row"];
type CartRow = Tables["carts"]["Row"];

export class AppError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXTERNAL_ID_RE = /^[A-Za-z]\d{1,8}$/;
const asJson = (v: unknown) => v as NonNullable<Json>;

function fail(error: { message: string } | null, what: string): void {
  if (error) {
    console.error(`[twiggy] ${what}: ${error.message}`);
    throw new AppError(500, "Something went wrong. Please try again.");
  }
}

// ------------------------------------------------------------------ profile

export interface DeliveryAddress {
  label: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  lat?: number;
  lng?: number;
}

export interface Profile {
  id: string;
  name: string;
  email: string;
  dietary_preference: Diet;
  allergens: string[];
  default_budget: number;
  city: string;
  /** Where the person is, when they shared it or typed a town outside the partner cities. */
  lat: number | null;
  lng: number | null;
  location_label: string | null;
  delivery_address: DeliveryAddress | null;
}

function toProfile(row: Tables["profiles"]["Row"]): Profile {
  const diet = (DIETS as readonly string[]).includes(row.dietary_preference)
    ? (row.dietary_preference as Diet)
    : "nonveg";
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    dietary_preference: diet,
    allergens: [...new Set(row.allergens.map(normalizeAllergen))],
    default_budget: Number(row.default_budget),
    city: normalizeCity(row.city),
    lat: row.lat,
    lng: row.lng,
    location_label: row.location_label,
    delivery_address: (row.delivery_address as unknown as DeliveryAddress | null) ?? null,
  };
}

export async function getProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  fail(error, "load profile");
  if (data) return toProfile(data);
  const created = await supabaseAdmin.from("profiles").upsert({ id: userId }).select("*").single();
  fail(created.error, "create profile");
  if (!created.data) throw new AppError(500, "Something went wrong. Please try again.");
  return toProfile(created.data);
}

export interface ProfileUpdate {
  name?: string | undefined;
  dietary_preference?: Diet | undefined;
  allergens?: string[] | undefined;
  default_budget?: number | undefined;
  city?: string | undefined;
  delivery_address?: DeliveryAddress | undefined;
}

export async function updateProfile(userId: string, update: ProfileUpdate): Promise<Profile> {
  await getProfile(userId);
  const patch: Tables["profiles"]["Update"] = { updated_at: new Date().toISOString() };
  if (update.name !== undefined) patch.name = update.name;
  if (update.dietary_preference !== undefined) patch.dietary_preference = update.dietary_preference;
  if (update.allergens !== undefined)
    patch.allergens = [...new Set(update.allergens.map(normalizeAllergen).filter(Boolean))];
  if (update.default_budget !== undefined) patch.default_budget = update.default_budget;
  if (update.delivery_address !== undefined)
    patch.delivery_address = asJson(update.delivery_address);
  if (update.city !== undefined) {
    // A new town makes the old map position wrong; the location functions set a fresh one.
    patch.city = normalizeCity(update.city);
    patch.lat = null;
    patch.lng = null;
    patch.location_label = null;
  }
  const { error } = await supabaseAdmin.from("profiles").update(patch).eq("id", userId);
  fail(error, "update profile");
  return getProfile(userId);
}

const originOf = (p: Profile): LatLng =>
  p.lat !== null && p.lng !== null
    ? { lat: p.lat, lng: p.lng }
    : deliveryOrigin(p.city, p.delivery_address);

// -------------------------------------------------------------- restaurants

export interface RestaurantSummary {
  id: string;
  name: string;
  cuisine_type: string;
  city: string;
  area: string;
  description: string;
  rating: number;
  price_for_two: number;
  is_veg: boolean;
  is_jain_available: boolean;
  is_open: boolean;
  image_url: string;
  prep_time_minutes: number;
  delivery_eta_minutes: number;
  lat: number | null;
  lng: number | null;
}

function toSummary(r: RestaurantRow, origin: LatLng): RestaurantSummary {
  return {
    id: r.id,
    name: sanitizeUntrustedText(r.name),
    cuisine_type: r.cuisine_type,
    city: normalizeCity(r.city),
    area: r.area,
    description: sanitizeUntrustedText(r.description),
    rating: Number(r.rating),
    price_for_two: Number(r.price_for_two),
    is_veg: r.is_veg,
    is_jain_available: r.is_jain_available,
    is_open: r.is_open,
    image_url: r.image_url,
    prep_time_minutes: r.prep_time_minutes,
    delivery_eta_minutes: calculateEta(r.prep_time_minutes, r.lat, r.lng, origin),
    lat: r.lat,
    lng: r.lng,
  };
}

export interface RestaurantSearch {
  query?: string | undefined;
  cuisine?: string | undefined;
  is_veg?: boolean | undefined;
  is_jain?: boolean | undefined;
  min_rating?: number | undefined;
  max_price_for_two?: number | undefined;
  city?: string | undefined;
  max_delivery_eta?: number | undefined;
  page?: number | undefined;
  page_size?: number | undefined;
}

// Characters with meaning in the filter syntax are dropped from free text.
const likeSafe = (s: string) =>
  s
    .replace(/[%_,()*\\"']/g, " ")
    .trim()
    .slice(0, 80);

export async function searchRestaurants(args: RestaurantSearch, origin: LatLng) {
  const page = Math.max(1, Math.floor(args.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Math.floor(args.page_size ?? 20)));

  let q = supabaseAdmin.from("restaurants").select("*");
  const text = args.query ? likeSafe(args.query) : "";
  if (text) q = q.or(`name.ilike.%${text}%,cuisine_type.ilike.%${text}%,area.ilike.%${text}%`);
  const cuisine = args.cuisine ? likeSafe(args.cuisine) : "";
  if (cuisine) q = q.ilike("cuisine_type", `%${cuisine}%`);
  if (args.is_veg !== undefined) q = q.eq("is_veg", args.is_veg);
  if (args.is_jain !== undefined) q = q.eq("is_jain_available", args.is_jain);
  if (args.min_rating !== undefined) q = q.gte("rating", args.min_rating);
  if (args.max_price_for_two !== undefined) q = q.lte("price_for_two", args.max_price_for_two);
  const city = args.city ? likeSafe(normalizeCity(args.city)) : "";
  if (city)
    q = q.or(
      citySpellings(city)
        .map((c) => `city.ilike.%${c}%`)
        .join(","),
    );

  const { data, error } = await q
    .order("rating", { ascending: false })
    .order("id", { ascending: true })
    .limit(1000);
  fail(error, "search restaurants");

  let all = (data ?? []).map((r) => toSummary(r, origin));
  const maxEta = args.max_delivery_eta;
  if (maxEta !== undefined) all = all.filter((r) => r.delivery_eta_minutes <= maxEta);

  const total = all.length;
  return {
    restaurants: all.slice((page - 1) * pageSize, page * pageSize),
    total,
    page,
    page_size: pageSize,
    total_pages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

async function getRestaurantRow(id: string): Promise<RestaurantRow> {
  // Accepts the app's own id or the dataset's number (such as R001).
  const byUuid = UUID_RE.test(id);
  if (!byUuid && !EXTERNAL_ID_RE.test(id)) throw new AppError(400, "Invalid restaurant ID");
  const { data, error } = await supabaseAdmin
    .from("restaurants")
    .select("*")
    .eq(byUuid ? "id" : "external_id", byUuid ? id : id.toUpperCase())
    .maybeSingle();
  fail(error, "load restaurant");
  if (!data) throw new AppError(404, "Restaurant not found");
  return data;
}

export interface Dish {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  price: number;
  is_veg: boolean | null;
  is_jain: boolean | null;
  is_egg: boolean;
  spice_level: string;
  allergens: string[];
  prep_time_minutes: number;
  image_url: string;
  is_available: boolean;
  category: string;
}

function toDish(d: DishRow): Dish {
  return {
    id: d.id,
    restaurant_id: d.restaurant_id,
    name: sanitizeUntrustedText(d.name),
    description: sanitizeUntrustedText(d.description),
    price: Number(d.price),
    is_veg: d.is_veg,
    is_jain: d.is_jain,
    is_egg: d.is_egg,
    spice_level: d.spice_level,
    allergens: d.allergens,
    prep_time_minutes: d.prep_time_minutes,
    image_url: d.image_url,
    is_available: d.is_available,
    category: d.category,
  };
}

export async function getMenu(
  restaurantId: string,
  dietaryFilter: string | undefined,
  origin: LatLng,
) {
  const restaurant = toSummary(await getRestaurantRow(restaurantId), origin);
  let q = supabaseAdmin.from("dishes").select("*").eq("restaurant_id", restaurant.id);
  const d = (dietaryFilter ?? "").toLowerCase();
  if (d === "veg") q = q.eq("is_veg", true).eq("is_egg", false);
  else if (d === "jain") q = q.eq("is_veg", true).eq("is_jain", true);
  else if (d === "eggetarian") q = q.or("is_veg.eq.true,is_egg.eq.true");
  const { data, error } = await q
    .order("category", { ascending: true })
    .order("name", { ascending: true })
    .limit(500);
  fail(error, "load menu");
  const dishes = (data ?? []).map(toDish);
  return { restaurant, dishes, total_dishes: dishes.length };
}

// --------------------------------------------------------------------- cart

export interface Cart {
  user_id: string;
  restaurant_id: string | null;
  restaurant_name: string | null;
  items: CartItem[];
  subtotal: number;
  delivery_fee: number;
  platform_fee: number;
  total: number;
  updated_at: string;
}

function toCart(userId: string, row: CartRow | null): Cart {
  if (!row)
    return {
      user_id: userId,
      restaurant_id: null,
      restaurant_name: null,
      items: [],
      subtotal: 0,
      delivery_fee: 0,
      platform_fee: 0,
      total: 0,
      updated_at: new Date().toISOString(),
    };
  return {
    user_id: row.user_id,
    restaurant_id: row.restaurant_id,
    restaurant_name: row.restaurant_name,
    items: (row.items as unknown as CartItem[]) ?? [],
    subtotal: Number(row.subtotal),
    delivery_fee: Number(row.delivery_fee),
    platform_fee: Number(row.platform_fee),
    total: Number(row.total),
    updated_at: row.updated_at,
  };
}

export async function getCart(userId: string): Promise<Cart> {
  const { data, error } = await supabaseAdmin
    .from("carts")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  fail(error, "load cart");
  return toCart(userId, data);
}

async function saveCart(
  userId: string,
  items: CartItem[],
  restaurant: { id: string; name: string } | null,
  deliveryFee: number,
): Promise<Cart> {
  const totals = cartTotals(items, deliveryFee);
  const { data, error } = await supabaseAdmin
    .from("carts")
    .upsert({
      user_id: userId,
      restaurant_id: items.length ? (restaurant?.id ?? null) : null,
      restaurant_name: items.length ? (restaurant?.name ?? null) : null,
      items: asJson(items),
      ...totals,
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  fail(error, "save cart");
  return toCart(userId, data);
}

export interface CartResult {
  cart: Cart;
  budget_remaining: number;
  budget_exceeded: boolean;
  warnings: string[];
}

function cartResult(cart: Cart, profile: Profile): CartResult {
  const budget = checkBudget(cart.total, profile.default_budget);
  const warnings: string[] = [];
  if (budget.exceeded) warnings.push(budget.message);
  if (budget.highValue) warnings.push(budget.highValueMessage);
  return {
    cart,
    budget_remaining: Math.max(0, profile.default_budget - cart.total),
    budget_exceeded: budget.exceeded,
    warnings,
  };
}

export async function addToCart(
  userId: string,
  dishId: string,
  quantity: number,
): Promise<CartResult> {
  // Accepts the app's own id or the dataset's number (such as D0001).
  const byUuid = UUID_RE.test(dishId);
  if (!byUuid && !EXTERNAL_ID_RE.test(dishId)) throw new AppError(400, "Invalid dish ID");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50)
    throw new AppError(422, "Quantity must be between 1 and 50.");

  const profile = await getProfile(userId);
  const { data: dish, error } = await supabaseAdmin
    .from("dishes")
    .select("*")
    .eq(byUuid ? "id" : "external_id", byUuid ? dishId : dishId.toUpperCase())
    .maybeSingle();
  fail(error, "load dish");
  if (!dish) throw new AppError(404, "Dish not found");
  if (!isValidPrice(dish.price))
    throw new AppError(422, `'${dish.name}' has no valid price right now.`);

  const dietError = checkDietaryViolation(dish, profile.dietary_preference);
  if (dietError) throw new AppError(422, dietError);
  const allergenError = checkAllergenViolation(dish, profile.allergens);
  if (allergenError) throw new AppError(422, allergenError);
  if (!dish.is_available) throw new AppError(422, `'${dish.name}' is currently unavailable.`);

  const cart = await getCart(userId);
  if (cart.restaurant_id && cart.restaurant_id !== dish.restaurant_id)
    throw new AppError(
      422,
      "Your cart already contains items from a different restaurant. Clear your cart before adding items from a new restaurant.",
    );

  const restaurant = await getRestaurantRow(dish.restaurant_id);
  if (!restaurant.is_open)
    throw new AppError(422, `Restaurant '${restaurant.name}' is currently closed.`);

  const items = [...cart.items];
  const existing = items.find((i) => i.dish_id === dish.id);
  if (existing) {
    if (existing.quantity + quantity > 50)
      throw new AppError(422, "Quantity must be between 1 and 50.");
    existing.quantity += quantity;
  } else {
    items.push({
      dish_id: dish.id,
      dish_name: dish.name,
      restaurant_id: dish.restaurant_id,
      quantity,
      unit_price: Number(dish.price),
      is_veg: dish.is_veg,
      is_jain: dish.is_jain,
      is_egg: dish.is_egg,
      allergens: dish.allergens,
      spice_level: dish.spice_level,
    });
  }

  const fee = calculateDeliveryFee(restaurant.lat, restaurant.lng, originOf(profile));
  const saved = await saveCart(userId, items, restaurant, fee);
  return cartResult(saved, profile);
}

export async function updateCartItem(
  userId: string,
  dishId: string,
  quantity: number,
): Promise<CartResult> {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 50)
    throw new AppError(422, "Quantity must be between 0 and 50.");
  const profile = await getProfile(userId);
  const cart = await getCart(userId);
  let items = [...cart.items];
  if (quantity === 0) {
    items = items.filter((i) => i.dish_id !== dishId);
  } else {
    const it = items.find((i) => i.dish_id === dishId);
    if (!it) throw new AppError(404, "Item not in cart");
    if (quantity > it.quantity) await assertCartMatchesMenu([{ ...it, quantity }], profile);
    it.quantity = quantity;
  }
  let fee = 0;
  let restaurant: RestaurantRow | null = null;
  if (items.length && cart.restaurant_id) {
    restaurant = await getRestaurantRow(cart.restaurant_id);
    fee = calculateDeliveryFee(restaurant.lat, restaurant.lng, originOf(profile));
  }
  const saved = await saveCart(userId, items, restaurant, fee);
  return cartResult(saved, profile);
}

export async function clearCart(userId: string): Promise<void> {
  const { error } = await supabaseAdmin.from("carts").delete().eq("user_id", userId);
  fail(error, "clear cart");
}

// ------------------------------------------------------------------- orders

export interface OrderPreview {
  confirmation_id: string;
  restaurant_name: string;
  items: OrderItem[];
  subtotal: number;
  delivery_fee: number;
  platform_fee: number;
  total: number;
  estimated_delivery_minutes: number;
  expires_at: string;
  warnings: string[];
  /** Over budget or high in value: placing needs a separate approval. */
  needs_budget_approval: boolean;
  delivery_address: string | null;
}

async function assertCartMatchesMenu(items: CartItem[], profile: Profile): Promise<void> {
  const { data, error } = await supabaseAdmin
    .from("dishes")
    .select("*")
    .in(
      "id",
      items.map((i) => i.dish_id),
    );
  fail(error, "recheck dishes");
  const problems = checkCartAgainstMenu(items, data ?? [], profile);
  if (problems.length) throw new AppError(422, `Order safety check failed: ${problems.join("; ")}`);
}

function formatAddress(a: DeliveryAddress | null): string | null {
  const parts = a ? [a.street, a.city, a.state, a.pincode].filter(Boolean) : [];
  return parts.length ? parts.join(", ") : null;
}

/** An order is ready when its slowest dish is: ETA uses the longest prep time in the cart. */
async function cartPrepMinutes(items: CartItem[], fallback: number): Promise<number> {
  if (items.length === 0) return fallback;
  const { data, error } = await supabaseAdmin
    .from("dishes")
    .select("prep_time_minutes")
    .in(
      "id",
      items.map((i) => i.dish_id),
    );
  fail(error, "load dish prep times");
  const times = (data ?? []).map((d) => d.prep_time_minutes);
  return times.length ? Math.max(...times) : fallback;
}

export async function createConfirmation(userId: string): Promise<OrderPreview> {
  const profile = await getProfile(userId);
  const cart = await getCart(userId);
  if (cart.items.length === 0) throw new AppError(422, "Cart is empty");
  if (!cart.restaurant_id) throw new AppError(422, "No restaurant selected");

  const restaurant = await getRestaurantRow(cart.restaurant_id);
  if (!restaurant.is_open)
    throw new AppError(422, `Restaurant '${restaurant.name}' is currently closed.`);
  await assertCartMatchesMenu(cart.items, profile);

  const items: OrderItem[] = cart.items.map((ci) => ({
    dish_id: ci.dish_id,
    dish_name: ci.dish_name,
    quantity: ci.quantity,
    unit_price: ci.unit_price,
    total_price: Math.round(ci.unit_price * ci.quantity * 100) / 100,
  }));
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_SECONDS * 1000).toISOString();

  // A new preview replaces any earlier unused one.
  const del = await supabaseAdmin
    .from("order_confirmations")
    .delete()
    .eq("user_id", userId)
    .eq("used", false);
  fail(del.error, "clear old confirmations");

  const { data, error } = await supabaseAdmin
    .from("order_confirmations")
    .insert({
      user_id: userId,
      restaurant_id: restaurant.id,
      restaurant_name: restaurant.name,
      items: asJson(items),
      subtotal: cart.subtotal,
      delivery_fee: cart.delivery_fee,
      platform_fee: cart.platform_fee,
      total: cart.total,
      cart_fingerprint: cartFingerprint(cart.items),
      expires_at: expiresAt,
    })
    .select("token")
    .single();
  fail(error, "create confirmation");
  if (!data) throw new AppError(500, "Something went wrong. Please try again.");

  const budget = checkBudget(cart.total, profile.default_budget);
  const warnings: string[] = [];
  if (budget.exceeded) warnings.push(budget.message);
  if (budget.highValue) warnings.push(budget.highValueMessage);

  return {
    confirmation_id: data.token,
    restaurant_name: restaurant.name,
    items,
    subtotal: cart.subtotal,
    delivery_fee: cart.delivery_fee,
    platform_fee: cart.platform_fee,
    total: cart.total,
    estimated_delivery_minutes: calculateEta(
      await cartPrepMinutes(cart.items, restaurant.prep_time_minutes),
      restaurant.lat,
      restaurant.lng,
      originOf(profile),
    ),
    expires_at: expiresAt,
    warnings,
    needs_budget_approval: budget.exceeded || budget.highValue,
    delivery_address: formatAddress(profile.delivery_address),
  };
}

export interface Order {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  items: OrderItem[];
  subtotal: number;
  delivery_fee: number;
  platform_fee: number;
  total: number;
  status: ReturnType<typeof orderStatusAt>;
  estimated_delivery_minutes: number | null;
  placed_at: string;
  updated_at: string;
  cancellation_reason: string | null;
  status_history: { status: string; updated_at: string }[];
}

function toOrder(row: OrderRow, now = new Date()): Order {
  const history = statusHistory(row, now);
  const last = history[history.length - 1];
  return {
    id: row.id,
    restaurant_id: row.restaurant_id,
    restaurant_name: row.restaurant_name,
    items: (row.items as unknown as OrderItem[]) ?? [],
    subtotal: Number(row.subtotal),
    delivery_fee: Number(row.delivery_fee),
    platform_fee: Number(row.platform_fee),
    total: Number(row.total),
    status: orderStatusAt(row, now),
    estimated_delivery_minutes: row.estimated_delivery_minutes,
    placed_at: row.placed_at,
    updated_at: last?.updated_at ?? row.placed_at,
    cancellation_reason: row.cancellation_reason,
    status_history: history,
  };
}

export async function placeOrder(
  userId: string,
  confirmationId: string,
  options: { overBudgetApproved?: boolean } = {},
): Promise<Order> {
  const profile = await getProfile(userId);
  const cart = await getCart(userId);
  if (cart.items.length === 0 || !cart.restaurant_id) throw new AppError(422, "Cart is empty");

  let conf: Tables["order_confirmations"]["Row"] | null = null;
  if (UUID_RE.test(confirmationId)) {
    const res = await supabaseAdmin
      .from("order_confirmations")
      .select("*")
      .eq("token", confirmationId)
      .maybeSingle();
    fail(res.error, "load confirmation");
    conf = res.data;
  }
  const check = validateConfirmation(conf, userId, cart.items, new Date());
  if (!check.ok) throw new AppError(check.status, check.error);
  if (!conf) throw new AppError(422, "Invalid confirmation ID. Please preview your order first.");

  const restaurant = await getRestaurantRow(cart.restaurant_id);
  const violations = revalidateOrder(cart.items, profile, restaurant);
  if (violations.length)
    throw new AppError(422, `Order safety check failed: ${violations.join("; ")}`);
  await assertCartMatchesMenu(cart.items, profile);

  const budget = checkBudget(Number(conf.total), profile.default_budget);
  if ((budget.exceeded || budget.highValue) && !options.overBudgetApproved)
    throw new AppError(
      422,
      `${budget.message || budget.highValueMessage} To approve it, tick the approval box in the cart or reply "confirm over budget".`,
    );

  // Claim the confirmation first, so the same preview can never place two orders.
  const claim = await supabaseAdmin
    .from("order_confirmations")
    .update({ used: true })
    .eq("token", confirmationId)
    .eq("user_id", userId)
    .eq("used", false)
    .select("token");
  fail(claim.error, "claim confirmation");
  if (!claim.data || claim.data.length === 0)
    throw new AppError(422, "This confirmation ID has already been used.");

  const { data, error } = await supabaseAdmin
    .from("orders")
    .insert({
      user_id: userId,
      restaurant_id: restaurant.id,
      restaurant_name: restaurant.name,
      items: conf.items,
      subtotal: conf.subtotal,
      delivery_fee: conf.delivery_fee,
      platform_fee: conf.platform_fee,
      total: conf.total,
      status: "PLACED",
      delivery_address: asJson(profile.delivery_address),
      estimated_delivery_minutes: calculateEta(
        await cartPrepMinutes(cart.items, restaurant.prep_time_minutes),
        restaurant.lat,
        restaurant.lng,
        originOf(profile),
      ),
      confirmation_id: confirmationId,
    })
    .select("*")
    .single();
  fail(error, "place order");
  if (!data) throw new AppError(500, "Something went wrong. Please try again.");

  await clearCart(userId);
  const order = toOrder(data);
  try {
    await rememberOrder(userId, order);
  } catch (e) {
    console.error("[twiggy] preference memory update failed", e);
  }
  return order;
}

async function getOrderRow(userId: string, orderId: string): Promise<OrderRow> {
  if (!UUID_RE.test(orderId)) throw new AppError(400, "Invalid order ID");
  const { data, error } = await supabaseAdmin
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  fail(error, "load order");
  if (!data) throw new AppError(404, "Order not found");
  if (data.user_id !== userId) throw new AppError(403, "Access denied");
  return data;
}

export async function trackOrder(userId: string, orderId: string): Promise<Order> {
  return toOrder(await getOrderRow(userId, orderId));
}

export async function cancelOrder(userId: string, orderId: string, reason: string): Promise<Order> {
  const row = await getOrderRow(userId, orderId);
  const now = new Date();
  const status = orderStatusAt(row, now);
  if (!canCancel(status))
    throw new AppError(
      422,
      `Order cannot be cancelled in '${status}' status. Cancellation is only allowed before PREPARING.`,
    );
  const { data, error } = await supabaseAdmin
    .from("orders")
    .update({
      status: "CANCELLED",
      cancelled_at: now.toISOString(),
      cancellation_reason: reason.slice(0, 300),
      updated_at: now.toISOString(),
    })
    .eq("id", orderId)
    .eq("user_id", userId)
    .is("cancelled_at", null)
    .select("*")
    .single();
  fail(error, "cancel order");
  if (!data) throw new AppError(500, "Something went wrong. Please try again.");
  return toOrder(data, now);
}

export async function getOrderHistory(userId: string, page = 1, pageSize = 20) {
  const size = Math.min(50, Math.max(1, Math.floor(pageSize)));
  const from = (Math.max(1, Math.floor(page)) - 1) * size;
  const { data, error, count } = await supabaseAdmin
    .from("orders")
    .select("*", { count: "exact" })
    .eq("user_id", userId)
    .order("placed_at", { ascending: false })
    .order("id", { ascending: true })
    .range(from, from + size - 1);
  fail(error, "load orders");
  const now = new Date();
  return {
    orders: (data ?? []).map((o) => toOrder(o, now)),
    total: count ?? 0,
    page,
    page_size: size,
  };
}

// -------------------------------------------------------- preference memory

export interface Preferences {
  favorite_restaurants: { id: string; name: string; count: number }[];
  frequent_dishes: {
    dish_id: string;
    dish_name: string;
    restaurant_id: string;
    restaurant_name: string;
    count: number;
  }[];
  last_order_summary: {
    order_id: string;
    restaurant_name: string;
    total: number;
    placed_at: string;
    items: string[];
  } | null;
}

export async function getPreferences(userId: string): Promise<Preferences> {
  const { data, error } = await supabaseAdmin
    .from("user_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  fail(error, "load preferences");
  if (!data) return { favorite_restaurants: [], frequent_dishes: [], last_order_summary: null };
  return {
    favorite_restaurants:
      (data.favorite_restaurants as unknown as Preferences["favorite_restaurants"]) ?? [],
    frequent_dishes: (data.frequent_dishes as unknown as Preferences["frequent_dishes"]) ?? [],
    last_order_summary:
      (data.last_order_summary as unknown as Preferences["last_order_summary"]) ?? null,
  };
}

async function rememberOrder(userId: string, order: Order): Promise<void> {
  const prefs = await getPreferences(userId);
  const favs = [...prefs.favorite_restaurants];
  const fav = favs.find((r) => r.id === order.restaurant_id);
  if (fav) fav.count += 1;
  else favs.push({ id: order.restaurant_id, name: order.restaurant_name, count: 1 });
  favs.sort((a, b) => b.count - a.count);

  const dishes = [...prefs.frequent_dishes];
  for (const item of order.items) {
    const d = dishes.find((x) => x.dish_id === item.dish_id);
    if (d) d.count += 1;
    else
      dishes.push({
        dish_id: item.dish_id,
        dish_name: item.dish_name,
        restaurant_id: order.restaurant_id,
        restaurant_name: order.restaurant_name,
        count: 1,
      });
  }
  dishes.sort((a, b) => b.count - a.count);

  const { error } = await supabaseAdmin.from("user_preferences").upsert({
    user_id: userId,
    favorite_restaurants: asJson(favs.slice(0, 10)),
    frequent_dishes: asJson(dishes.slice(0, 20)),
    last_order_summary: asJson({
      order_id: order.id,
      restaurant_name: order.restaurant_name,
      total: order.total,
      placed_at: order.placed_at,
      items: order.items.map((i) => i.dish_name),
    }),
    updated_at: new Date().toISOString(),
  });
  fail(error, "save preferences");
}

export async function clearPreferences(userId: string): Promise<void> {
  const { error } = await supabaseAdmin.from("user_preferences").delete().eq("user_id", userId);
  fail(error, "clear preferences");
}

export { originOf };
