/**
 * The map's position in the address: /#zoom/lat/lng (plus bearing and pitch when the
 * map is turned or tilted), the same format MapLibre uses, so older links still work.
 * It lets a reload or a bookmark reopen the same view. The part after # never leaves
 * the browser.
 *
 * Once someone has used "Near me", the position is rounded to two decimal places
 * (about 1 km), so a link they copy or share doesn't reveal exactly where they were.
 */

export type MapView = {
  zoom: number;
  lat: number;
  lng: number;
  bearing: number;
  pitch: number;
};

/** Two decimal places: about 1.1 km north–south, about 0.9 km east–west in Arkansas. */
const COARSE_DECIMALS = 2;

/** Reads "#12/35.38/-94.39" (or without the #). Anything malformed or out of range gives null. */
export function parseMapHash(hash: string, { minZoom = 0, maxZoom = 22 } = {}): MapView | null {
  const parts = hash.replace(/^#/, "").split("&")[0].split("/");
  if (parts.length < 3 || parts.length > 5 || parts.some((part) => part.trim() === "")) return null;

  const [zoom, lat, lng, bearing = 0, pitch = 0] = parts.map(Number);
  if (![zoom, lat, lng, bearing, pitch].every(Number.isFinite)) return null;
  if (zoom < minZoom || zoom > maxZoom) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (bearing < -180 || bearing > 180 || pitch < 0 || pitch > 85) return null;

  return { zoom, lat, lng, bearing, pitch };
}

/**
 * "#12.5/35.3859/-94.3985". By default, just enough decimals to put the centre back
 * within half a pixel at this zoom (as MapLibre does); `coarse` caps that at two.
 */
export function formatMapHash(view: MapView, { coarse = false } = {}): string {
  const zoom = Math.round(view.zoom * 100) / 100;
  // From MapLibre: 512 px × 2^zoom across 360 degrees, to within half a pixel.
  const exact = Math.max(0, Math.ceil((zoom * Math.LN2 + Math.log(512 / 360 / 0.5)) / Math.LN10));
  const decimals = coarse ? Math.min(exact, COARSE_DECIMALS) : exact;
  const round = (degrees: number) => {
    const factor = 10 ** decimals;
    // `|| 0` turns -0 into 0.
    return Math.round(degrees * factor) / factor || 0;
  };

  let hash = `#${zoom}/${round(view.lat)}/${round(view.lng)}`;
  const bearing = Math.round(view.bearing * 10) / 10;
  const pitch = Math.round(view.pitch);
  if (bearing || pitch) hash += `/${bearing}`;
  if (pitch) hash += `/${pitch}`;
  return hash;
}
