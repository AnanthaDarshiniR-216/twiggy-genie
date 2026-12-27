// Real places near a person, live from Google Maps. Server-only: the keys never reach the browser.
// Every caller has already verified who the person is, and each search returns a handful of places.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { enforceLimit } from "./limits.server";
import {
  isDeliveryCity,
  isValidLatLng,
  searchBox,
  toNearbyPlace,
  type NearbyPlace,
} from "./places";
import { normalizeCity, type LatLng } from "./rules";
import { AppError, originOf, type Profile } from "./service.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_maps";
const MAX_RESULTS = 8;
const DEFAULT_RADIUS_KM = 8;
const MAX_RADIUS_KM = 40;
const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.shortFormattedAddress",
  "places.formattedAddress",
  "places.location",
  "places.rating",
  "places.userRatingCount",
  "places.priceLevel",
  "places.primaryTypeDisplayName",
  "places.currentOpeningHours.openNow",
  "places.googleMapsUri",
  "places.editorialSummary",
  "places.servesVegetarianFood",
  "places.delivery",
  "places.takeout",
].join(",");

function gatewayHeaders(): Record<string, string> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
  if (!lovableKey || !mapsKey) {
    console.error("[places] Google Maps connection is not configured");
    throw new AppError(503, "Nearby places are not available right now.");
  }
  return { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": mapsKey };
}

async function gateway(path: string, init: RequestInit): Promise<unknown> {
  const response = await fetch(`${GATEWAY_URL}${path}`, {
    ...init,
    headers: { ...gatewayHeaders(), ...(init.headers as Record<string, string> | undefined) },
  });
  if (!response.ok) {
    const body = await response.text();
    console.error(
      `[places] Google Maps request failed [${response.status}]: ${body.slice(0, 500)}`,
    );
    throw new AppError(
      502,
      "Couldn't reach the map service right now. Please try again in a moment.",
    );
  }
  return response.json();
}

interface GeocodeResult {
  formatted_address?: string;
  address_components?: { long_name?: string; types?: string[] }[];
  geometry?: { location?: { lat?: number; lng?: number } };
}

const LOCALITY_TYPES = [
  "locality",
  "postal_town",
  "administrative_area_level_3",
  "administrative_area_level_2",
  "administrative_area_level_1",
];

function townOf(result: GeocodeResult): string | null {
  for (const type of LOCALITY_TYPES) {
    const hit = result.address_components?.find((c) => c.types?.includes(type));
    if (hit?.long_name) return hit.long_name;
  }
  return null;
}

async function geocode(params: Record<string, string>): Promise<GeocodeResult[]> {
  const qs = new URLSearchParams(params).toString();
  const data = (await gateway(`/maps/api/geocode/json?${qs}`, { method: "GET" })) as {
    status?: string;
    results?: GeocodeResult[];
  };
  if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
    console.error(`[places] geocoding status ${data.status ?? "unknown"}`);
    throw new AppError(
      502,
      "Couldn't reach the map service right now. Please try again in a moment.",
    );
  }
  return data.results ?? [];
}

interface SavedLocation {
  city: string;
  lat: number | null;
  lng: number | null;
  location_label: string | null;
}

async function saveLocation(userId: string, loc: SavedLocation): Promise<void> {
  const { error } = await supabaseAdmin
    .from("profiles")
    .update({ ...loc, updated_at: new Date().toISOString() })
    .eq("id", userId);
  if (error) {
    console.error(`[places] save location: ${error.message}`);
    throw new AppError(500, "Something went wrong. Please try again.");
  }
}

/** Saves a town the person typed. Any town works; partner cities keep their own centre. */
export async function saveTypedCity(userId: string, typed: string): Promise<void> {
  const city = normalizeCity(typed);
  if (isDeliveryCity(city)) {
    const known = city.charAt(0).toUpperCase() + city.slice(1).toLowerCase();
    await saveLocation(userId, { city: known, lat: null, lng: null, location_label: null });
    return;
  }
  await enforceLimit(userId, "maps");
  const [first] = await geocode({ address: city, region: "in" });
  const point = first?.geometry?.location;
  if (!first || !point || !isValidLatLng(point.lat, point.lng))
    throw new AppError(
      400,
      `We couldn't find "${city}" on the map. Try a nearby town or add the state.`,
    );
  await saveLocation(userId, {
    city: normalizeCity(townOf(first) ?? city).slice(0, 100),
    lat: point.lat as number,
    lng: point.lng as number,
    location_label: (first.formatted_address ?? city).slice(0, 200),
  });
}

/** Saves the spot the person's phone or browser reported. */
export async function saveCurrentPosition(userId: string, here: LatLng): Promise<void> {
  if (!isValidLatLng(here.lat, here.lng))
    throw new AppError(400, "That location doesn't look right.");
  await enforceLimit(userId, "maps");
  const results = await geocode({ latlng: `${here.lat},${here.lng}` });
  const town = results.map(townOf).find((t): t is string => !!t);
  const label = results.find((r) =>
    r.address_components?.some((c) => c.types?.includes("locality")),
  )?.formatted_address;
  await saveLocation(userId, {
    city: normalizeCity(town ?? "My location").slice(0, 100),
    lat: here.lat,
    lng: here.lng,
    location_label: (label ?? results[0]?.formatted_address ?? null)?.slice(0, 200) ?? null,
  });
}

/** Where to search from. A town saved before locations existed is looked up once and remembered. */
async function searchOrigin(profile: Profile): Promise<LatLng> {
  if (isValidLatLng(profile.lat, profile.lng) || isDeliveryCity(profile.city))
    return originOf(profile);
  const [first] = await geocode({ address: profile.city, region: "in" });
  const point = first?.geometry?.location;
  if (!first || !point || !isValidLatLng(point.lat, point.lng))
    throw new AppError(
      400,
      `We couldn't find "${profile.city}" on the map. Please set your location on the Profile page.`,
    );
  const origin = { lat: point.lat as number, lng: point.lng as number };
  await saveLocation(profile.id, {
    city: profile.city,
    ...origin,
    location_label: (first.formatted_address ?? profile.city).slice(0, 200),
  });
  return origin;
}

export interface NearbySearch {
  query?: string | undefined;
  open_now?: boolean | undefined;
  radius_km?: number | undefined;
}

export interface NearbyResult {
  near: string;
  places: NearbyPlace[];
}

// Short-lived, per-instance cache so repeat searches don't cost another Maps call.
const CACHE_MS = 5 * 60_000;
const CACHE_MAX = 200;
const cache = new Map<string, { at: number; places: NearbyPlace[] }>();
export const clearPlacesCache = () => cache.clear();

/** Real restaurants, cafes and eateries around the person, nearest matches first. */
export async function findNearby(profile: Profile, search: NearbySearch): Promise<NearbyResult> {
  const near = profile.location_label ?? profile.city;
  const origin = await searchOrigin(profile);
  const text = (search.query ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const radius = Math.min(MAX_RADIUS_KM, Math.max(1, search.radius_km ?? DEFAULT_RADIUS_KM));
  const key = JSON.stringify([
    origin.lat.toFixed(3),
    origin.lng.toFixed(3),
    text.toLowerCase(),
    radius,
    !!search.open_now,
  ]);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return { near, places: hit.places };
  await enforceLimit(profile.id, "maps");
  const data = (await gateway("/places/v1/places:searchText", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-FieldMask": FIELD_MASK },
    body: JSON.stringify({
      textQuery: text || "restaurants",
      pageSize: MAX_RESULTS,
      locationRestriction: { rectangle: searchBox(origin, radius) },
      ...(search.open_now ? { openNow: true } : {}),
    }),
  })) as { places?: unknown[] };

  const places = (data.places ?? [])
    .map((p) => toNearbyPlace(p, origin))
    .filter((p): p is NearbyPlace => p !== null)
    .slice(0, MAX_RESULTS);
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), places });
  return { near, places };
}
