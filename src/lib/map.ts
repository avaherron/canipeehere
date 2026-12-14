import type { LngLatLike, TransformStyleFunction } from "maplibre-gl";

/** OpenFreeMap's "Liberty" basemap: free, no API key, no cookies. */
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

/**
 * Where the map opens: Fort Smith, AR, while it's the only area with places.
 * MapLibre takes [longitude, latitude].
 */
export const START_CENTER: LngLatLike = [-94.3985, 35.3859];

/** The only area with places so far, as Near me names it when you're far from it. */
export const START_AREA_NAME = "Fort Smith";

/** Roughly the whole city on a phone screen. */
export const INITIAL_ZOOM = 12;

const link = (href: string, text: string) =>
  `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;

/**
 * Our own OpenStreetMap credit, always shown on the map.
 * It covers both the basemap and our place data, which also comes
 * from OSM. ODbL requires this credit; do not remove it or hide it.
 */
export const OSM_CREDIT = `© ${link("https://www.openstreetmap.org/copyright", "OpenStreetMap contributors")}`;

/** The basemap's own credits, minus its OpenStreetMap line (OSM_CREDIT covers that). */
const BASEMAP_CREDIT = [
  link("https://openfreemap.org", "OpenFreeMap"),
  link("https://www.openmaptiles.org/", "© OpenMapTiles"),
].join(" ");

/**
 * The basemap's tile service credits OSM as "Data from OpenStreetMap". We show the
 * standard "© OpenStreetMap contributors" wording instead (OSM_CREDIT), so this sets
 * OpenFreeMap's vector source to credit just OpenFreeMap and OpenMapTiles.
 * (The credit text isn't in the style file; MapLibre fetches it with the tiles, and
 * a credit set here takes its place.)
 */
export const swapBasemapCredits: TransformStyleFunction = (_previous, next) => ({
  ...next,
  sources: Object.fromEntries(
    Object.entries(next.sources).map(([id, source]) => {
      const fromOpenFreeMap =
        source.type === "vector" &&
        [source.url, ...(source.tiles ?? [])].some((url) =>
          url?.startsWith("https://tiles.openfreemap.org/"),
        );
      return [id, fromOpenFreeMap ? { ...source, attribution: BASEMAP_CREDIT } : source];
    }),
  ),
});
