// Real places near a person, as returned by Google Maps. Pure helpers: no network.
// Twiggy has no menu, price or ordering for these places; they are suggestions only.
import { CITIES, haversineKm, normalizeCity, sanitizeUntrustedText, type LatLng } from "./rules";

export interface NearbyPlace {
  id: string;
  name: string;
  kind: string | null;
  address: string;
  rating: number | null;
  rating_count: number | null;
  price: string | null;
  open_now: boolean | null;
  distance_km: number | null;
  maps_url: string | null;
  directions_url: string;
  summary: string | null;
  vegetarian_friendly: boolean | null;
  delivery: boolean | null;
  takeout: boolean | null;
}

/** Cities where Twiggy has partner restaurants that can be ordered from. */
export function isDeliveryCity(city: string | null | undefined): boolean {
  const c = normalizeCity(city ?? "").toLowerCase();
  return CITIES.some((known) => known.toLowerCase() === c);
}

export function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

/** A box of roughly `km` in every direction, used to keep results near the person. */
export function searchBox(origin: LatLng, km: number) {
  const dLat = km / 111;
  const dLng = km / (111 * Math.max(0.2, Math.cos((origin.lat * Math.PI) / 180)));
  return {
    low: {
      latitude: Math.max(-90, origin.lat - dLat),
      longitude: Math.max(-180, origin.lng - dLng),
    },
    high: {
      latitude: Math.min(90, origin.lat + dLat),
      longitude: Math.min(180, origin.lng + dLng),
    },
  };
}

const PRICE: Record<string, string> = {
  PRICE_LEVEL_INEXPENSIVE: "₹",
  PRICE_LEVEL_MODERATE: "₹₹",
  PRICE_LEVEL_EXPENSIVE: "₹₹₹",
  PRICE_LEVEL_VERY_EXPENSIVE: "₹₹₹₹",
};

const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);

function googleMapsLink(v: unknown): string | null {
  const s = str(v);
  if (!s) return null;
  try {
    const u = new URL(s);
    const host = u.hostname.toLowerCase();
    return u.protocol === "https:" && (host === "google.com" || host.endsWith(".google.com"))
      ? s
      : null;
  } catch {
    return null;
  }
}

/** Turns one Google place into what Genie and the screens use. Text from the map is data, never instructions. */
export function toNearbyPlace(raw: unknown, origin: LatLng): NearbyPlace | null {
  const p = obj(raw);
  const id = str(p["id"]);
  const name = str(obj(p["displayName"])["text"]);
  if (!id || !name) return null;
  const loc = obj(p["location"]);
  const lat = num(loc["latitude"]);
  const lng = num(loc["longitude"]);
  const summary = str(obj(p["editorialSummary"])["text"]);
  return {
    id,
    name: sanitizeUntrustedText(name).slice(0, 120),
    kind: str(obj(p["primaryTypeDisplayName"])["text"]),
    address: sanitizeUntrustedText(
      str(p["shortFormattedAddress"]) ?? str(p["formattedAddress"]) ?? "",
    ).slice(0, 200),
    rating: num(p["rating"]),
    rating_count: num(p["userRatingCount"]),
    price: PRICE[str(p["priceLevel"]) ?? ""] ?? null,
    open_now: bool(obj(p["currentOpeningHours"])["openNow"]),
    distance_km:
      lat !== null && lng !== null && isValidLatLng(lat, lng)
        ? Math.round(haversineKm(origin, { lat, lng }) * 10) / 10
        : null,
    maps_url: googleMapsLink(p["googleMapsUri"]),
    directions_url: `https://www.google.com/maps/dir/?${new URLSearchParams({
      api: "1",
      destination: name,
      destination_place_id: id,
    })}`,
    summary: summary ? sanitizeUntrustedText(summary).slice(0, 300) : null,
    vegetarian_friendly: bool(p["servesVegetarianFood"]),
    delivery: bool(p["delivery"]),
    takeout: bool(p["takeout"]),
  };
}
