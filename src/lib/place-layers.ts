import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { matchNeeds, type Need } from "./needs";
import type { PlaceProperties } from "./places";

/**
 * How places are drawn on the map. Colours match the brand tokens in globals.css.
 * With filters chosen, each dot shows how well its place matches:
 * 1. Teal, filled: meets every chosen need (or no filters chosen).
 * 2. Amber, filled: a close match (meets some).
 * 3. White with a grey ring: meets none, or nothing reported yet.
 * Filled vs outlined differ in brightness, not just colour, so they read for
 * colour-blind visitors too.
 */
const ACCENT = "#0b6463";
const NEAR_MISS = "#9a4a07";
const GROUND = "#f4f6f5";
const INK = "#14212b";
/** Grey for "no match": 5.2:1 against the ground colour, so cluster numbers stay readable. */
const MUTED = "#5f6a71";

export const PLACES_SOURCE = "places";

export const PLACE_LAYERS = {
  /** Several nearby places shown as one numbered circle when zoomed out. */
  clusters: "place-clusters",
  clusterCounts: "place-cluster-counts",
  /** One dot per place. */
  points: "place-points",
  /** A ring around the place whose card is open. */
  selected: "place-selected",
} as const;

export type PlaceCollection = GeoJSON.FeatureCollection<GeoJSON.Point, PlaceProperties>;

const isCluster: ExpressionSpecification = ["has", "point_count"];
const isPlace: ExpressionSpecification = ["!", ["has", "point_count"]];
const selectedFilter = (id: number | null): ExpressionSpecification => ["==", ["get", "id"], id ?? -1];

/** 2 = meets every chosen need (or none chosen), 1 = some, 0 = none. */
function levelOf(place: PlaceProperties, needs: readonly Need[]): number {
  const match = matchNeeds(place.needs, needs);
  return !match || match.level === "all" ? 2 : match.level === "some" ? 1 : 0;
}

/** The places with each one's match level added, ready for the map. */
function withLevels(data: PlaceCollection, needs: readonly Need[]): GeoJSON.FeatureCollection {
  return {
    ...data,
    features: data.features.map((feature) => ({
      ...feature,
      properties: { ...feature.properties, level: levelOf(feature.properties, needs) },
    })),
  };
}

/** Picks a value by match level: [all, some, none]. */
const byLevel = (level: ExpressionSpecification, [all, some, none]: [string, string, string]): ExpressionSpecification => [
  "match",
  level,
  2,
  all,
  1,
  some,
  none,
];

/**
 * A font the basemap already uses, preferring bold, so cluster numbers can be drawn.
 * (The map can only draw text in fonts its style provides.)
 */
function labelFont(map: MapLibreMap): string[] {
  const fonts = map
    .getStyle()
    .layers.flatMap((layer) =>
      layer.type === "symbol" && Array.isArray(layer.layout?.["text-font"])
        ? [layer.layout["text-font"] as string[]]
        : [],
    );
  return fonts.find((font) => font.some((name) => /bold/i.test(name))) ?? fonts[0] ?? ["Noto Sans Bold"];
}

/** Adds the places and their layers. Call once the map's style has loaded. */
export function addPlaceLayers(map: MapLibreMap, data: PlaceCollection, needs: readonly Need[]) {
  map.addSource(PLACES_SOURCE, {
    type: "geojson",
    data: withLevels(data, needs),
    cluster: true,
    clusterRadius: 44,
    // From street level (zoom 15) in, every place gets its own dot.
    clusterMaxZoom: 14,
    // A numbered circle takes the colour of the best match inside it.
    clusterProperties: { best: ["max", ["get", "level"]] },
  });

  const best: ExpressionSpecification = ["get", "best"];
  map.addLayer({
    id: PLACE_LAYERS.clusters,
    type: "circle",
    source: PLACES_SOURCE,
    filter: isCluster,
    paint: {
      "circle-color": byLevel(best, [ACCENT, NEAR_MISS, GROUND]),
      "circle-radius": ["step", ["get", "point_count"], 15, 10, 19, 50, 23],
      "circle-stroke-width": 2,
      "circle-stroke-color": byLevel(best, [GROUND, GROUND, MUTED]),
    },
  });

  map.addLayer({
    id: PLACE_LAYERS.clusterCounts,
    type: "symbol",
    source: PLACES_SOURCE,
    filter: isCluster,
    layout: {
      "text-field": ["get", "point_count_abbreviated"],
      "text-font": labelFont(map),
      "text-size": 13,
      "text-allow-overlap": true,
    },
    paint: { "text-color": byLevel(best, [GROUND, GROUND, MUTED]) },
  });

  const level: ExpressionSpecification = ["get", "level"];
  map.addLayer({
    id: PLACE_LAYERS.points,
    type: "circle",
    source: PLACES_SOURCE,
    filter: isPlace,
    // Best matches are drawn on top.
    layout: { "circle-sort-key": level },
    paint: {
      "circle-color": byLevel(level, [ACCENT, NEAR_MISS, GROUND]),
      "circle-radius": 7,
      "circle-stroke-width": 2,
      "circle-stroke-color": byLevel(level, [GROUND, GROUND, MUTED]),
    },
  });

  map.addLayer({
    id: PLACE_LAYERS.selected,
    type: "circle",
    source: PLACES_SOURCE,
    filter: ["all", isPlace, selectedFilter(null)],
    paint: {
      "circle-color": byLevel(level, [ACCENT, NEAR_MISS, GROUND]),
      "circle-radius": 10,
      "circle-stroke-width": 3,
      "circle-stroke-color": INK,
    },
  });
}

/** Recolours the dots for a new set of chosen needs. */
export function updatePlaceLevels(map: MapLibreMap, data: PlaceCollection, needs: readonly Need[]) {
  map.getSource<GeoJSONSource>(PLACES_SOURCE)?.setData(withLevels(data, needs));
}

/** Rings the place with this id, or clears the ring when id is null. */
export function showSelectedPlace(map: MapLibreMap, id: number | null) {
  if (!map.getLayer(PLACE_LAYERS.selected)) return;
  map.setFilter(PLACE_LAYERS.selected, ["all", isPlace, selectedFilter(id)]);
}
