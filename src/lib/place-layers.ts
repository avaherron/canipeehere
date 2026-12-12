import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";

/** How places are drawn on the map. Colours match the brand tokens in globals.css. */
const ACCENT = "#0b6463";
const GROUND = "#f4f6f5";
const INK = "#14212b";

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

const isCluster: ExpressionSpecification = ["has", "point_count"];
const isPlace: ExpressionSpecification = ["!", ["has", "point_count"]];
const selectedFilter = (id: number | null): ExpressionSpecification => ["==", ["get", "id"], id ?? -1];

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

/** Adds the places data and its layers. Call once the map's style has loaded. */
export function addPlaceLayers(map: MapLibreMap) {
  map.addSource(PLACES_SOURCE, {
    type: "geojson",
    data: new URL("/api/places", window.location.origin).href,
    cluster: true,
    clusterRadius: 44,
    // From street level (zoom 15) in, every place gets its own dot.
    clusterMaxZoom: 14,
  });

  map.addLayer({
    id: PLACE_LAYERS.clusters,
    type: "circle",
    source: PLACES_SOURCE,
    filter: isCluster,
    paint: {
      "circle-color": ACCENT,
      "circle-radius": ["step", ["get", "point_count"], 15, 10, 19, 50, 23],
      "circle-stroke-width": 2,
      "circle-stroke-color": GROUND,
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
    paint: { "text-color": GROUND },
  });

  map.addLayer({
    id: PLACE_LAYERS.points,
    type: "circle",
    source: PLACES_SOURCE,
    filter: isPlace,
    paint: {
      "circle-color": ACCENT,
      "circle-radius": 7,
      "circle-stroke-width": 2,
      "circle-stroke-color": GROUND,
    },
  });

  map.addLayer({
    id: PLACE_LAYERS.selected,
    type: "circle",
    source: PLACES_SOURCE,
    filter: ["all", isPlace, selectedFilter(null)],
    paint: {
      "circle-color": ACCENT,
      "circle-radius": 10,
      "circle-stroke-width": 3,
      "circle-stroke-color": INK,
    },
  });
}

/** Rings the place with this id, or clears the ring when id is null. */
export function showSelectedPlace(map: MapLibreMap, id: number | null) {
  if (!map.getLayer(PLACE_LAYERS.selected)) return;
  map.setFilter(PLACE_LAYERS.selected, ["all", isPlace, selectedFilter(id)]);
}
