/**
 * Distances for "Near me". Everything here runs in the visitor's browser: their
 * location is never sent to the server (see src/lib/my-location.ts).
 */

export type LngLat = { lng: number; lat: number };

/** The Earth's mean radius in metres. */
const EARTH_RADIUS = 6_371_008.8;
const METRES_PER_MILE = 1609.344;

/**
 * How far counts as "near": about 25 miles. Beyond that, Near me says there are no
 * places near you yet, rather than suggesting a two-hour drive.
 */
export const NEARBY_METRES = 40_000;

/** Straight-line ("as the crow flies") distance in metres, by the haversine formula. */
export function distanceMetres(a: LngLat, b: LngLat): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "Under 0.1 mi", "0.4 mi", "12 mi". */
export function formatMiles(metres: number): string {
  const miles = metres / METRES_PER_MILE;
  if (miles < 0.1) return "Under 0.1 mi";
  if (miles < 9.95) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles).toLocaleString("en-US")} mi`;
}

/** The places, each with its distance from `origin`, nearest first. */
export function byDistance<T extends LngLat>(places: readonly T[], origin: LngLat): { place: T; metres: number }[] {
  return places
    .map((place) => ({ place, metres: distanceMetres(origin, place) }))
    .sort((a, b) => a.metres - b.metres);
}
