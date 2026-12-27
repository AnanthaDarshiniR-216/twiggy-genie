import { FoodImage, photoFor } from "@/components/food-image";
import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Clock, Leaf, Search, Star } from "lucide-react";
import { z } from "zod";
import { formatEta, formatPrice } from "@/lib/format";
import { getMyProfile, listRestaurants } from "@/lib/twiggy.functions";

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  veg: z.boolean().optional().catch(undefined),
  rating: z.number().optional().catch(undefined),
  price: z.number().optional().catch(undefined),
});

export const Route = createFileRoute("/_authenticated/app/restaurants/")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Restaurants — Twiggy Genie" }] }),
  component: RestaurantsPage,
});

const chip = (on: boolean) =>
  `flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-all ${
    on
      ? "border-primary/50 bg-primary/15 text-primary-soft"
      : "border-border text-muted-foreground hover:border-input"
  }`;

function RestaurantsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [text, setText] = useState(search.q ?? "");
  const fetchRestaurants = useServerFn(listRestaurants);
  const fetchProfile = useServerFn(getMyProfile);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });

  const { data, isPending, isError } = useQuery({
    queryKey: ["restaurants", search, profile?.city ?? null],
    queryFn: () =>
      fetchRestaurants({
        data: {
          page_size: 50,
          ...(search.q ? { query: search.q } : {}),
          ...(search.veg ? { is_veg: true } : {}),
          ...(search.rating ? { min_rating: Math.min(5, Math.max(0, search.rating)) } : {}),
          ...(search.price ? { max_price_for_two: Math.max(0, search.price) } : {}),
        },
      }),
  });

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    void navigate({
      to: ".",
      search: (prev) => {
        const { q: _old, ...rest } = prev;
        return q ? { ...rest, q } : rest;
      },
    });
  };

  const toggle = (key: "veg" | "rating" | "price", value: boolean | number) =>
    void navigate({
      to: ".",
      search: (prev) => {
        const { [key]: current, ...rest } = prev;
        return current === value ? rest : { ...rest, [key]: value };
      },
    });

  const restaurants = data?.restaurants ?? [];

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-8">
        <h1 className="font-display mb-2 text-3xl font-bold text-foreground">
          Discover Restaurants
        </h1>
        <p className="text-muted-foreground">
          {profile ? `Delivering in ${profile.city}` : "Restaurants near you"}
        </p>
      </div>

      <form onSubmit={handleSearch} className="mb-6 flex gap-3">
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            className="absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            aria-label="Search restaurants"
            className="input-field pl-10"
            placeholder="Search restaurants or cuisines..."
            maxLength={100}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <button type="submit" className="btn-primary px-5">
          Search
        </button>
      </form>

      <div className="mb-8 flex flex-wrap gap-3">
        <button
          aria-pressed={!!search.veg}
          onClick={() => toggle("veg", true)}
          className={chip(!!search.veg)}
        >
          <Leaf size={14} /> Veg Only
        </button>
        {[4.0, 4.5].map((r) => (
          <button
            key={r}
            aria-pressed={search.rating === r}
            onClick={() => toggle("rating", r)}
            className={chip(search.rating === r)}
          >
            <Star size={14} /> {r.toFixed(1)}+
          </button>
        ))}
        {[500, 800].map((p) => (
          <button
            key={p}
            aria-pressed={search.price === p}
            onClick={() => toggle("price", p)}
            className={chip(search.price === p)}
          >
            Under ₹{p}
          </button>
        ))}
      </div>

      {isPending ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="surface h-56 animate-pulse bg-secondary" />
          ))}
        </div>
      ) : isError ? (
        <div className="py-24 text-center text-destructive">
          Could not load restaurants. Please try again.
        </div>
      ) : restaurants.length === 0 ? (
        <div className="py-24 text-center text-muted-foreground">No restaurants found</div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {restaurants.map((r) => (
            <Link
              key={r.id}
              to="/app/restaurants/$id"
              params={{ id: r.id }}
              className="surface group block overflow-hidden transition-colors hover:border-primary/40"
            >
              <div className="relative h-36 overflow-hidden bg-linear-to-br from-accent to-secondary">
                {r.image_url ? (
                  <img
                    src={r.image_url}
                    alt={r.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <FoodImage
                    src={photoFor(r.cuisine_type)}
                    alt={`Illustrative ${r.cuisine_type} food`}
                    className="h-full w-full transition-transform duration-500 group-hover:scale-105"
                  />
                )}
                {!r.is_open && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                    <span className="rounded-full bg-background/70 px-3 py-1 text-sm font-semibold text-foreground">
                      Closed
                    </span>
                  </div>
                )}
                {r.is_veg && (
                  <div className="chip absolute top-2 left-2 border-success/40 bg-background/80 text-success">
                    🌿 Pure Veg
                  </div>
                )}
              </div>
              <div className="p-4">
                <div className="mb-1 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <h3 className="truncate text-sm leading-tight font-semibold text-foreground">
                    {r.name}
                  </h3>
                  <div className="flex shrink-0 items-center gap-1">
                    <Star size={12} className="fill-warning text-warning" />
                    <span className="text-xs font-medium text-foreground">
                      {r.rating.toFixed(1)}
                    </span>
                  </div>
                </div>
                <p className="mb-3 truncate text-xs text-muted-foreground">
                  {r.cuisine_type} • {r.area || r.city}
                </p>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Clock size={11} />
                    {formatEta(r.delivery_eta_minutes)}
                  </div>
                  <span>{formatPrice(r.price_for_two)} for 2</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
