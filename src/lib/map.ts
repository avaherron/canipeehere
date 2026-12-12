import type { LngLatLike, TransformStyleFunction } from "maplibre-gl";

/** OpenFreeMap's "Liberty" basemap: free, no API key, no cookies. */
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

/** Downtown Rogers, AR. MapLibre takes [longitude, latitude]. */
export const ROGERS_CENTER: LngLatLike = [-94.1185, 36.332];

/** Roughly the whole city on a phone screen. */
export const INITIAL_ZOOM = 12;

const link = (href: string, text: string) =>
  `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;

/**
 * Our own OpenStreetMap credit, always shown on the map.
 * It covers both the basemap and (once imported) our place data, which also comes
 * from OSM. ODbL requires this credit; do not remove it or hide it.
 */
export const OSM_CREDIT = `© ${link("https://www.openstreetmap.org/copyright", "OpenStreetMap contributors")}`;

/** The basemap's own credits, minus its OpenStreetMap line (OSM_CREDIT covers that). */
const BASEMAP_CREDIT = [
  link("https://openfreemap.org", "OpenFreeMap"),
  link("https://www.openmaptiles.org/", "© OpenMapTiles"),
].join(" ");

/**
 * The Liberty style credits OSM as "Data from OpenStreetMap". We show the standard
 * "© OpenStreetMap contributors" wording instead, so this swaps any source credit
 * that mentions OpenStreetMap for the OpenFreeMap + OpenMapTiles credit. If the
 * style ever changes so nothing matches, its original credit is left alone.
 */
export const swapBasemapCredits: TransformStyleFunction = (_previous, next) => ({
  ...next,
  sources: Object.fromEntries(
    Object.entries(next.sources).map(([id, source]) =>
      "attribution" in source &&
      typeof source.attribution === "string" &&
      /openstreetmap/i.test(source.attribution)
        ? [id, { ...source, attribution: BASEMAP_CREDIT }]
        : [id, source],
    ),
  ),
});
