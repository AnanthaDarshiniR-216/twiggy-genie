import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Clock, ShoppingCart, Star } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { formatPrice, spiceIcon } from "@/lib/format";
import { getRestaurantMenu } from "@/lib/twiggy.functions";

export const Route = createFileRoute("/_authenticated/app/restaurants/$id")({
  head: () => ({ meta: [{ title: "Menu — Twiggy Genie" }] }),
  component: RestaurantDetailPage,
});

function RestaurantDetailPage() {
  const { id } = Route.useParams();
  const fetchMenu = useServerFn(getRestaurantMenu);
  const { addItem, cart } = useCart();
  const { data, isPending, isError } = useQuery({
    queryKey: ["menu", id],
    queryFn: () => fetchMenu({ data: { restaurantId: id } }),
    retry: false,
  });

  const back = (
    <Link
      to="/app/restaurants"
      className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft size={16} />
      Back to restaurants
    </Link>
  );

  if (isPending)
    return <div className="animate-pulse p-8 text-muted-foreground">Loading menu...</div>;
  if (isError || !data.ok)
    return (
      <div className="p-4 sm:p-8">
        {back}
        <p className="text-destructive">Restaurant not found</p>
      </div>
    );

  const { restaurant, dishes } = data.data;
  const categories = [...new Set(dishes.map((d) => d.category || "Other"))].sort();
  const cartCount = cart.data?.items.reduce((n, i) => n + i.quantity, 0) ?? 0;

  return (
    <div className="p-4 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        {back}
        {cartCount > 0 && (
          <Link to="/app/chat" className="btn-secondary px-3 py-2">
            <ShoppingCart size={14} /> Cart ({cartCount})
          </Link>
        )}
      </div>

      <div className="surface mb-8 p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent text-3xl">
            {restaurant.image_url ? (
              <img
                src={restaurant.image_url}
                alt={restaurant.name}
                className="h-full w-full object-cover"
              />
            ) : (
              "🍽️"
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-bold text-foreground">{restaurant.name}</h1>
              {!restaurant.is_open && (
                <span className="chip border-destructive/30 bg-destructive/15 text-destructive">
                  Closed
                </span>
              )}
              {restaurant.is_veg && (
                <span className="chip border-success/40 text-success">Pure Veg</span>
              )}
            </div>
            <p className="mb-3 text-sm text-muted-foreground">
              {restaurant.cuisine_type} •{" "}
              {[restaurant.area, restaurant.city].filter(Boolean).join(", ")}
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Star size={14} className="fill-warning text-warning" />
                <span>{restaurant.rating.toFixed(1)}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock size={14} />
                <span>{restaurant.delivery_eta_minutes} min ETA</span>
              </div>
              <span>{formatPrice(restaurant.price_for_two)} for 2</span>
            </div>
          </div>
        </div>
      </div>

      {dishes.length === 0 && <p className="text-muted-foreground">No dishes listed yet.</p>}

      {categories.map((cat) => (
        <div key={cat} className="mb-10">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-foreground">
            <span className="h-5 w-1 rounded-full bg-primary" />
            {cat}
          </h2>
          <div className="space-y-3">
            {dishes
              .filter((d) => (d.category || "Other") === cat)
              .map((dish) => (
                <div
                  key={dish.id}
                  className="surface flex items-center gap-4 p-4 transition-colors hover:border-primary/30"
                >
                  {dish.image_url ? (
                    <img
                      src={dish.image_url}
                      alt={dish.name}
                      loading="lazy"
                      className="h-16 w-16 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="hidden h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-accent text-2xl sm:flex">
                      {dish.is_veg ? "🥗" : dish.is_egg ? "🍳" : "🍗"}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground">{dish.name}</span>
                      {dish.is_veg ? (
                        <span className="chip border-success/40 text-success">Veg</span>
                      ) : dish.is_egg ? (
                        <span className="chip border-warning/40 text-warning">Egg</span>
                      ) : (
                        <span className="chip border-destructive/40 text-destructive">Non-veg</span>
                      )}
                      {dish.is_jain && (
                        <span className="chip border-primary/40 text-primary-soft">Jain</span>
                      )}
                    </div>
                    {dish.description && (
                      <p className="mb-2 line-clamp-2 text-xs text-muted-foreground">
                        {dish.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {spiceIcon(dish.spice_level)} {dish.spice_level.replace("_", " ")}
                      </span>
                      <span>⏱ {dish.prep_time_minutes}m</span>
                      {dish.allergens.length > 0 && (
                        <span className="text-primary-soft">⚠ {dish.allergens.join(", ")}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <span className="font-bold text-foreground">{formatPrice(dish.price)}</span>
                    {!restaurant.is_open ? (
                      <span className="text-xs text-destructive">Closed</span>
                    ) : !dish.is_available ? (
                      <span className="text-xs text-muted-foreground">Unavailable</span>
                    ) : (
                      <button
                        aria-label={`Add ${dish.name}`}
                        disabled={addItem.isPending}
                        onClick={() => addItem.mutate(dish.id)}
                        className="btn-primary rounded-lg px-3 py-1.5 text-xs"
                      >
                        <ShoppingCart size={12} />
                        Add
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
