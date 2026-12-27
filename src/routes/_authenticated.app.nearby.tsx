import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LocationPicker } from "@/components/location-picker";
import { PlaceCard } from "@/components/place-card";
import { findPlacesNearMe, getMyProfile } from "@/lib/twiggy.functions";

export const Route = createFileRoute("/_authenticated/app/nearby")({
  head: () => ({ meta: [{ title: "Nearby restaurants — Twiggy Genie" }] }),
  component: NearbyPage,
});

function NearbyPage() {
  const fetchProfile = useServerFn(getMyProfile);
  const findPlaces = useServerFn(findPlacesNearMe);
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: () => fetchProfile() });
  const [query, setQuery] = useState("");
  const [openNow, setOpenNow] = useState(false);
  const search = useMutation({
    mutationFn: () =>
      findPlaces({
        data: { open_now: openNow, ...(query.trim() ? { query: query.trim() } : {}) },
      }),
  });

  return (
    <div className="max-w-5xl p-4 sm:p-8">
      <h1 className="font-display text-3xl font-bold text-foreground">Nearby restaurants</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        Real places from Google Maps, for discovery only. To order, use the{" "}
        <Link to="/app/restaurants" className="text-primary-soft underline">
          demo catalogue
        </Link>
        .
      </p>
      <div className="surface mb-6 grid gap-4 p-4 md:grid-cols-2">
        <LocationPicker current={profile?.location_label ?? profile?.city ?? "…"} />
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            search.mutate();
          }}
        >
          <input
            aria-label="What are you looking for"
            className="input-field"
            placeholder="Biryani, bakery, pure veg…"
            maxLength={80}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={openNow}
              onChange={(e) => setOpenNow(e.target.checked)}
            />
            Open now only
          </label>
          <button type="submit" disabled={search.isPending} className="btn-primary w-full">
            {search.isPending ? "Searching…" : "Search nearby"}
          </button>
        </form>
      </div>
      {search.data && !search.data.ok && <p className="text-destructive">{search.data.error}</p>}
      {search.isError && <p className="text-destructive">Search failed. Please try again.</p>}
      {search.data?.ok && (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            {search.data.data.places.length} places near {search.data.data.near} · Google Maps
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {search.data.data.places.map((p) => (
              <PlaceCard key={p.id} place={p} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
