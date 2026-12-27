import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import * as svc from "./twiggy/service.server";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

// Rule failures (allergen, diet, expired preview...) come back as a message the
// screen can show; anything unexpected is logged and reported generically.
async function attempt<T>(run: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (e) {
    if (e instanceof svc.AppError) return { ok: false, error: e.message };
    console.error("[twiggy] unexpected error", e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

const id = z.string().uuid();

export const getMyProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => svc.getProfile(context.userId));

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        name: z.string().trim().min(1).max(100).optional(),
        dietary_preference: z.enum(["veg", "nonveg", "jain", "eggetarian"]).optional(),
        allergens: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
        default_budget: z.number().min(0).max(1_000_000).optional(),
        city: z.string().trim().min(1).max(100).optional(),
        delivery_address: z
          .object({
            label: z.string().trim().max(40).default("Home"),
            street: z.string().trim().max(200),
            city: z.string().trim().max(100),
            state: z.string().trim().max(100),
            pincode: z.string().trim().max(12),
          })
          .optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) =>
    attempt(async () => {
      const { city, ...rest } = data;
      const current = await svc.getProfile(context.userId);
      if (city !== undefined && city.toLowerCase() !== current.city.toLowerCase()) {
        const { saveTypedCity } = await import("./twiggy/places.server");
        await saveTypedCity(context.userId, city);
      }
      return svc.updateProfile(context.userId, rest);
    }),
  );

/** Saves the position the person's device reported, so Genie can look around them. */
export const setMyLocation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).parse(d),
  )
  .handler(async ({ data, context }) =>
    attempt(async () => {
      const { saveCurrentPosition } = await import("./twiggy/places.server");
      await saveCurrentPosition(context.userId, data);
      return svc.getProfile(context.userId);
    }),
  );

/** Real places to eat around the signed-in person, live from Google Maps. */
export const findPlacesNearMe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ query: z.string().trim().max(80).optional() }).parse(d))
  .handler(async ({ data, context }) =>
    attempt(async () => {
      const { findNearby } = await import("./twiggy/places.server");
      return findNearby(await svc.getProfile(context.userId), data);
    }),
  );

export const listRestaurants = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        query: z.string().max(100).optional(),
        is_veg: z.boolean().optional(),
        min_rating: z.number().min(0).max(5).optional(),
        max_price_for_two: z.number().min(0).optional(),
        city: z.string().max(100).optional(),
        page_size: z.number().int().min(1).max(100).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const profile = await svc.getProfile(context.userId);
    return svc.searchRestaurants(
      { ...data, city: data.city ?? profile.city },
      svc.originOf(profile),
    );
  });

export const getRestaurantMenu = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ restaurantId: id }).parse(d))
  .handler(async ({ data, context }) =>
    attempt(async () => {
      const profile = await svc.getProfile(context.userId);
      return svc.getMenu(data.restaurantId, undefined, svc.originOf(profile));
    }),
  );

export const getMyCart = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => svc.getCart(context.userId));

export const addCartItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ dishId: id, quantity: z.number().int().min(1).max(50).default(1) }).parse(d),
  )
  .handler(async ({ data, context }) =>
    attempt(() => svc.addToCart(context.userId, data.dishId, data.quantity)),
  );

export const setCartItemQuantity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ dishId: id, quantity: z.number().int().min(0).max(50) }).parse(d),
  )
  .handler(async ({ data, context }) =>
    attempt(() => svc.updateCartItem(context.userId, data.dishId, data.quantity)),
  );

export const emptyMyCart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => attempt(() => svc.clearCart(context.userId)));

export const previewMyOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => attempt(() => svc.createConfirmation(context.userId)));

export const placeMyOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        confirmationId: z.string().min(1).max(100),
        approveOverBudget: z.boolean().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) =>
    attempt(() =>
      svc.placeOrder(context.userId, data.confirmationId, {
        overBudgetApproved: data.approveOverBudget,
      }),
    ),
  );

export const listMyOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => svc.getOrderHistory(context.userId, 1, 50));

export const getMyOrder = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: id }).parse(d))
  .handler(async ({ data, context }) =>
    attempt(() => svc.trackOrder(context.userId, data.orderId)),
  );

export const cancelMyOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: id }).parse(d))
  .handler(async ({ data, context }) =>
    attempt(() => svc.cancelOrder(context.userId, data.orderId, "User requested cancellation")),
  );

export const getMyPreferences = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => svc.getPreferences(context.userId));

export const clearMyPreferences = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => attempt(() => svc.clearPreferences(context.userId)));

/** A token that lets the person's own AI app use Twiggy as them, over MCP. */
export const createMcpToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) =>
    attempt(async () => {
      const { signMcpToken } = await import("./twiggy/mcp-token.server");
      return signMcpToken(context.userId);
    }),
  );
