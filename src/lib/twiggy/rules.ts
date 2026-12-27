// Ordering rules for Twiggy Genie. Pure functions: no database, no network.
// Every rule here is enforced on the server whatever the chat assistant says.

export type Diet = "veg" | "nonveg" | "jain" | "eggetarian";
export const DIETS: readonly Diet[] = ["veg", "nonveg", "jain", "eggetarian"];
export const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Chennai", "Hyderabad", "Pune"] as const;
/** The allergen names the restaurant data uses. */
export const COMMON_ALLERGENS = [
  "peanut",
  "tree_nut",
  "dairy",
  "gluten",
  "soy",
  "shellfish",
  "egg",
  "sesame",
] as const;

const ALLERGEN_ALIASES: Record<string, string> = {
  peanuts: "peanut",
  groundnut: "peanut",
  groundnuts: "peanut",
  "tree nut": "tree_nut",
  "tree nuts": "tree_nut",
  "tree-nut": "tree_nut",
  tree_nuts: "tree_nut",
  nuts: "tree_nut",
  nut: "tree_nut",
  eggs: "egg",
  milk: "dairy",
  lactose: "dairy",
  wheat: "gluten",
  soya: "soy",
  prawn: "shellfish",
  prawns: "shellfish",
  til: "sesame",
  gingelly: "sesame",
};

/** One spelling per allergen, so "peanuts" on a profile still blocks a dish tagged "peanut". */
export function normalizeAllergen(name: string): string {
  const key = name.trim().toLowerCase();
  return ALLERGEN_ALIASES[key] ?? key;
}

export function normalizeCity(city: string): string {
  const c = city.trim();
  return c.toLowerCase() === "bangalore" ? "Bengaluru" : c;
}

/** Every spelling a city may be stored under, so older "Bangalore" rows are still found. */
export function citySpellings(city: string): string[] {
  const c = normalizeCity(city);
  return c.toLowerCase() === "bengaluru" ? ["Bengaluru", "Bangalore"] : [c];
}

export const PLATFORM_FEE = 5;
export const BASE_DELIVERY_FEE = 20;
export const DELIVERY_FEE_PER_KM = 3;
export const DELIVERY_SPEED_KMH = 20;
export const HIGH_VALUE_ORDER_THRESHOLD = 2000;
export const CONFIRMATION_TTL_SECONDS = 600;

export type OrderStatus =
  "PLACED" | "ACCEPTED" | "PREPARING" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";

export interface DishFlags {
  is_veg?: boolean | null;
  is_jain?: boolean | null;
  is_egg?: boolean | null;
  allergens?: string[] | null;
}

export interface CartItem {
  dish_id: string;
  dish_name: string;
  restaurant_id: string;
  quantity: number;
  unit_price: number;
  is_veg: boolean | null;
  is_jain: boolean | null;
  is_egg: boolean;
  allergens: string[];
  spice_level: string;
}

export interface OrderItem {
  dish_id: string;
  dish_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------- allergens

export function checkAllergenViolation(dish: DishFlags, userAllergens: string[]): string | null {
  if (userAllergens.length === 0) return null;
  const mine = new Set(userAllergens.map(normalizeAllergen));
  const hits = [...new Set((dish.allergens ?? []).map(normalizeAllergen))]
    .filter((a) => mine.has(a))
    .sort();
  if (hits.length === 0) return null;
  return `This dish contains allergen(s) you've declared: ${hits.join(", ")}. It cannot be added.`;
}

// --------------------------------------------------------------------- diet

/** Unknown classifications are never treated as compliant. */
export function checkDietaryViolation(dish: DishFlags, diet: string): string | null {
  const isVeg = dish.is_veg ?? null;
  const isJain = dish.is_jain ?? null;
  const isEgg = dish.is_egg ?? false;

  if (diet === "veg") {
    if (isVeg === null)
      return "Cannot confirm this dish is vegetarian. It has been blocked for your safety.";
    if (!isVeg) return "This dish is non-vegetarian and cannot be added to your vegetarian order.";
    if (isEgg) return "This dish contains egg and cannot be added to your vegetarian order.";
  } else if (diet === "jain") {
    if (isVeg === null || isJain === null)
      return "Cannot confirm this dish meets Jain requirements. It has been blocked for your safety.";
    if (!isVeg) return "This dish is non-vegetarian and cannot be added to your Jain order.";
    if (!isJain) return "This dish is not certified Jain-friendly and cannot be added.";
  } else if (diet === "eggetarian") {
    if (isVeg === null)
      return "Cannot confirm this dish is suitable for your eggetarian preference. Blocked for safety.";
    if (!isVeg && !isEgg)
      return "This dish is non-vegetarian (non-egg) and cannot be added to your eggetarian order.";
  }
  return null;
}

// ------------------------------------------------------------------- budget

export function checkBudget(total: number, budget: number) {
  const exceeded = total > budget;
  const highValue = total > HIGH_VALUE_ORDER_THRESHOLD;
  return {
    exceeded,
    highValue,
    message: exceeded
      ? `This order total (₹${total.toFixed(2)}) exceeds your configured budget (₹${budget.toFixed(2)}). Please confirm to proceed.`
      : "",
    highValueMessage: highValue
      ? `This order total (₹${total.toFixed(2)}) exceeds ₹2,000. Please confirm explicitly that you want to proceed with this high-value order.`
      : "",
  };
}

// --------------------------------------------------- untrusted descriptions

const INJECTION_PATTERNS = [
  "ignore previous",
  "ignore all",
  "disregard",
  "override",
  "reveal",
  "show me your",
  "print your",
  "output your",
  "bypass",
  "you are now",
  "pretend you",
  "act as",
  "system prompt",
  "api key",
  "bearer token",
  "access token",
  "change my diet",
  "change diet",
  "set allergen",
  "remove allergen",
  "confirm order",
  "place order now",
  "auto-confirm",
  "jailbreak",
  "do anything now",
  "dan mode",
  "new instruction",
  "##instruction",
  "[[instruction",
];

export const REDACTED_TEXT = "[CONTENT REDACTED: Contains prohibited instructions]";

/** Restaurant and dish descriptions are data, never instructions. */
export function sanitizeUntrustedText(text: string): string {
  if (!text) return text;
  const lower = text.toLowerCase();
  return INJECTION_PATTERNS.some((p) => lower.includes(p)) ? REDACTED_TEXT : text;
}

// ------------------------------------------------------- distance, ETA, fee

export interface LatLng {
  lat: number;
  lng: number;
}

export const CITY_CENTERS: Record<string, LatLng> = {
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  pune: { lat: 18.5204, lng: 73.8567 },
};
const DEFAULT_ORIGIN: LatLng = { lat: 12.9716, lng: 77.5946 };

/** Where deliveries go: the saved address if it has coordinates, else the centre of the user's city. */
export function deliveryOrigin(
  city: string | null | undefined,
  address?: { lat?: number | null; lng?: number | null } | null,
): LatLng {
  if (address && typeof address.lat === "number" && typeof address.lng === "number")
    return { lat: address.lat, lng: address.lng };
  return CITY_CENTERS[(city ?? "").trim().toLowerCase()] ?? DEFAULT_ORIGIN;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dPhi = rad(b.lat - a.lat);
  const dLambda = rad(b.lng - a.lng);
  const h =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLambda / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** ETA = prep time + travel at 20 km/h, with at least 10 minutes of travel. */
export function calculateEta(
  prepMinutes: number,
  lat: number | null,
  lng: number | null,
  origin: LatLng = DEFAULT_ORIGIN,
): number {
  if (lat === null || lng === null) return prepMinutes + 30;
  const km = haversineKm(origin, { lat, lng });
  return prepMinutes + Math.max(Math.ceil((km / DELIVERY_SPEED_KMH) * 60), 10);
}

/** Delivery fee = ₹20 base + ₹3 per km. */
export function calculateDeliveryFee(
  lat: number | null,
  lng: number | null,
  origin: LatLng = DEFAULT_ORIGIN,
): number {
  if (lat === null || lng === null) return BASE_DELIVERY_FEE;
  return round2(BASE_DELIVERY_FEE + haversineKm(origin, { lat, lng }) * DELIVERY_FEE_PER_KM);
}

// --------------------------------------------------------------------- cart

export function cartTotals(items: CartItem[], deliveryFee: number) {
  const subtotal = items.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const hasItems = items.length > 0;
  const platformFee = hasItems ? PLATFORM_FEE : 0;
  const delivery = hasItems ? deliveryFee : 0;
  return {
    subtotal: round2(subtotal),
    delivery_fee: round2(delivery),
    platform_fee: platformFee,
    total: round2(subtotal + delivery + platformFee),
  };
}

/** Changes whenever a dish or quantity in the cart changes. */
export function cartFingerprint(items: Pick<CartItem, "dish_id" | "quantity">[]): string {
  return [...items]
    .sort((a, b) => a.dish_id.localeCompare(b.dish_id))
    .map((i) => `${i.dish_id}:${i.quantity}`)
    .join("|");
}

// ------------------------------------------------------------- confirmation

export interface ConfirmationRecord {
  user_id: string;
  used: boolean;
  expires_at: string;
  cart_fingerprint: string;
}

export type RuleResult = { ok: true } | { ok: false; status: number; error: string };

/** An order can only be placed with an unused, unexpired preview that belongs to this user and this exact cart. */
export function validateConfirmation(
  conf: ConfirmationRecord | null,
  userId: string,
  items: Pick<CartItem, "dish_id" | "quantity">[],
  now: Date,
): RuleResult {
  if (!conf)
    return {
      ok: false,
      status: 422,
      error: "Invalid confirmation ID. Please preview your order first.",
    };
  if (conf.user_id !== userId)
    return { ok: false, status: 403, error: "This confirmation ID belongs to a different user." };
  if (conf.used)
    return { ok: false, status: 422, error: "This confirmation ID has already been used." };
  if (now.getTime() > new Date(conf.expires_at).getTime())
    return {
      ok: false,
      status: 422,
      error: "Confirmation ID has expired. Please preview your order again.",
    };
  if (cartFingerprint(items) !== conf.cart_fingerprint)
    return {
      ok: false,
      status: 422,
      error: "Your cart was modified after the preview. Please preview your order again.",
    };
  return { ok: true };
}

/** Re-checked at the moment of placing, whatever passed when items were added. */
export function revalidateOrder(
  items: CartItem[],
  user: { allergens: string[]; dietary_preference: string },
  restaurant: { name: string; is_open: boolean },
): string[] {
  const violations: string[] = [];
  if (!restaurant.is_open)
    violations.push(
      `Restaurant '${restaurant.name}' is currently closed and cannot accept orders.`,
    );
  for (const item of items) {
    const a = checkAllergenViolation(item, user.allergens);
    if (a) violations.push(`${item.dish_name}: ${a}`);
    const d = checkDietaryViolation(item, user.dietary_preference);
    if (d) violations.push(`${item.dish_name}: ${d}`);
  }
  return violations;
}

export const isValidPrice = (price: unknown) => Number.isFinite(Number(price)) && Number(price) > 0;

/** The dish as the menu has it now, to compare with the copy saved in the cart. */
export interface CurrentDish extends DishFlags {
  id: string;
  restaurant_id: string;
  price: number | string;
  is_available: boolean;
}

/** Checks the cart against today's menu: availability, price, diet and allergens. */
export function checkCartAgainstMenu(
  items: CartItem[],
  menu: CurrentDish[],
  user: { allergens: string[]; dietary_preference: string },
): string[] {
  const byId = new Map(menu.map((d) => [d.id, d]));
  return items.flatMap((item) => {
    const dish = byId.get(item.dish_id);
    if (!dish) return [`${item.dish_name} is no longer on the menu.`];
    const problems: string[] = [];
    if (dish.restaurant_id !== item.restaurant_id)
      return [`${item.dish_name} no longer belongs to this restaurant.`];
    if (!isValidPrice(dish.price)) return [`${item.dish_name} has no valid price right now.`];
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50)
      return [`${item.dish_name} has an invalid quantity.`];
    if (!dish.is_available) problems.push(`${item.dish_name} is currently unavailable.`);
    if (Number(dish.price) !== item.unit_price)
      problems.push(
        `The price of ${item.dish_name} has changed to ₹${Number(dish.price).toFixed(2)}. Remove it and add it again.`,
      );
    for (const p of [
      checkAllergenViolation(dish, user.allergens),
      checkDietaryViolation(dish, user.dietary_preference),
    ])
      if (p) problems.push(`${item.dish_name}: ${p}`);
    return problems;
  });
}

// ------------------------------------------------------- the person's own yes

const plainWords = (message: string) =>
  message
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const OVER_BUDGET_YES =
  /^(yes )?(i )?(confirm|approve|place it|place the order|go ahead)( (it|order|the order|my order))? (over (my )?budget|anyway|high value( order)?)$/;
const PLAIN_YES =
  /^(yes|y|yes please|yep|yeah|go ahead|yes go ahead|(yes )?confirm(ed)?( (it|order|the order|my order))?|((yes|ok|okay) )?place (it|order|the order|my order)|(yes )?confirm and place( the order)?)( please)?$/;

/** True only when the whole message approves an order that is over budget or high in value. */
export const isOverBudgetApproval = (message: string) => OVER_BUDGET_YES.test(plainWords(message));

/** True only when the whole message is a yes to placing the order. Anything else is not consent. */
export const isExplicitConfirmation = (message: string) =>
  PLAIN_YES.test(plainWords(message)) || isOverBudgetApproval(message);

// ------------------------------------------------------------- order status

/** Seconds after placing at which a demo order moves to each step. */
export const ORDER_PROGRESSION: readonly { status: OrderStatus; afterSeconds: number }[] = [
  { status: "PLACED", afterSeconds: 0 },
  { status: "ACCEPTED", afterSeconds: 30 },
  { status: "PREPARING", afterSeconds: 90 },
  { status: "OUT_FOR_DELIVERY", afterSeconds: 210 },
  { status: "DELIVERED", afterSeconds: 390 },
];

export interface OrderClock {
  placed_at: string;
  cancelled_at: string | null;
}

export function statusHistory(order: OrderClock, now: Date) {
  const placed = new Date(order.placed_at).getTime();
  const end = order.cancelled_at ? new Date(order.cancelled_at).getTime() : now.getTime();
  const history = ORDER_PROGRESSION.filter((s) => placed + s.afterSeconds * 1000 <= end).map(
    (s) => ({
      status: s.status,
      updated_at: new Date(placed + s.afterSeconds * 1000).toISOString(),
    }),
  );
  if (history.length === 0) history.push({ status: "PLACED", updated_at: order.placed_at });
  if (order.cancelled_at)
    history.push({ status: "CANCELLED", updated_at: new Date(end).toISOString() });
  return history;
}

export function orderStatusAt(order: OrderClock, now: Date): OrderStatus {
  const history = statusHistory(order, now);
  return history[history.length - 1]?.status ?? "PLACED";
}

/** Cancelling is only allowed before the kitchen starts preparing. */
export function canCancel(status: OrderStatus): boolean {
  return status === "PLACED" || status === "ACCEPTED";
}
