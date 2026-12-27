import { MapPin, Navigation, Star } from "lucide-react";
import type { NearbyPlace } from "@/lib/twiggy/places";

/** A real place from Google Maps. Discovery only: it can't be ordered from. */
export function PlaceCard({ place }: { place: NearbyPlace }) {
  return (
    <article className="surface animate-in fade-in w-full p-4 duration-500">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-foreground">{place.name}</h3>
        {place.rating !== null && (
          <span className="flex shrink-0 items-center gap-1 text-sm text-foreground">
            <Star size={13} className="fill-primary text-primary" />
            {place.rating}
            <span className="text-muted-foreground">({place.rating_count})</span>
          </span>
        )}
      </div>
      <p className="mt-1 flex gap-1.5 text-xs text-muted-foreground">
        <MapPin size={13} className="shrink-0" /> {place.address}
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        {place.open_now === null ? "Hours not listed" : place.open_now ? "Open now" : "Closed now"}
        {" · "}
        {place.distance_km === null ? "Distance unknown" : `${place.distance_km} km`}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
        <a
          href={place.directions_url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 font-medium text-primary-soft underline"
        >
          <Navigation size={13} /> Directions
        </a>
        {place.maps_url && (
          <a
            href={place.maps_url}
            target="_blank"
            rel="noreferrer"
            className="text-muted-foreground underline"
          >
            View on Google Maps
          </a>
        )}
      </div>
    </article>
  );
}
