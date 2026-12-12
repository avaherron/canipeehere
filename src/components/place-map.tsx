"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { PlaceCard } from "@/components/place-card";
import {
  INITIAL_ZOOM,
  MAP_STYLE_URL,
  OSM_CREDIT,
  START_CENTER,
  swapBasemapCredits,
} from "@/lib/map";
import { matchNeeds, NEEDS, parseNeeds } from "@/lib/needs";
import {
  addPlaceLayers,
  PLACE_LAYERS,
  PLACES_SOURCE,
  showSelectedPlace,
  updatePlaceLevels,
  type PlaceCollection,
} from "@/lib/place-layers";
import type { PlaceProperties } from "@/lib/places";

// Turbopack sees `new URL(..., import.meta.url)`, copies the file into the build
// output, and rewrites this to the served URL.
const WORKER_URL = new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href;

/** How far from a dot (in screen pixels) a tap still counts, so dots are easy to hit. */
const TAP_SLOP = 14;

/**
 * Full-bleed map with a dot for every place. MapLibre only runs in the browser,
 * so it is loaded after the page appears; until then the container shows the
 * ground colour.
 *
 * Chosen filters come from the address (?need=…); MapNav changes them there, and
 * the dots recolour to show how well each place matches.
 */
export function PlaceMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [selected, setSelected] = useState<PlaceProperties | null>(null);
  const dataRef = useRef<PlaceCollection | null>(null);

  const searchParams = useSearchParams();
  const needs = useMemo(() => parseNeeds(searchParams.getAll("need")), [searchParams]);
  // The map's callbacks are set up once, so they read the latest needs from here.
  const needsRef = useRef(needs);
  useEffect(() => {
    needsRef.current = needs;
    if (mapRef.current && dataRef.current) updatePlaceLevels(mapRef.current, dataRef.current, needs);
  }, [needs]);

  useEffect(() => {
    let cancelled = false;
    // Start fetching places straight away, alongside loading the map.
    const places: Promise<PlaceCollection> = fetch("/api/places").then((response) => response.json());

    import("maplibre-gl").then(({ Map, NavigationControl, setWorkerUrl }) => {
      const container = containerRef.current;
      if (cancelled || !container) return;

      // MapLibre does its heavy lifting in a background worker script. After bundling it
      // can't find that file by itself, so we point it at the copy the build ships.
      setWorkerUrl(WORKER_URL);

      let map: MapLibreMap;
      try {
        map = new Map({
          container,
          style: MAP_STYLE_URL,
          transformStyle: swapBasemapCredits,
          center: START_CENTER,
          zoom: INITIAL_ZOOM,
          // Keep the map's position in the address (#zoom/lat/lng), so Back from a
          // place page returns to the same view. Nothing is stored or sent anywhere.
          hash: true,
          // Keep the credit expanded so it is always visible, as OSM asks.
          attributionControl: { compact: false, customAttribution: OSM_CREDIT },
        });
      } catch {
        // MapLibre needs WebGL; a few old or locked-down browsers lack it.
        setUnsupported(true);
        return;
      }
      mapRef.current = map;

      map.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
      map.on("load", async () => {
        try {
          const data = await places;
          if (cancelled) return;
          dataRef.current = data;
          addPlaceLayers(map, data, needsRef.current);
        } catch {
          // The map still works without places; the list page offers another way in.
        }
      });
      map.on("click", (event) => handleTap(map, event, setSelected));

      for (const layer of [PLACE_LAYERS.points, PLACE_LAYERS.clusters]) {
        map.on("mouseenter", layer, () => (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", layer, () => (map.getCanvas().style.cursor = ""));
      }
    });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // Ring the selected dot, and let Escape close the card.
  const selectedId = selected?.id ?? null;
  useEffect(() => {
    if (mapRef.current) showSelectedPlace(mapRef.current, selectedId);
    if (selectedId === null) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedId]);

  return (
    <div className="absolute inset-0">
      <div
        ref={containerRef}
        className="h-full w-full"
        role="region"
        aria-label="Map of restaurants and public places"
      />
      {selected && (
        <PlaceCard
          place={selected}
          match={matchNeeds(selected.needs, needs, (need) =>
            selected.splits[NEEDS.indexOf(need)] === "s" ? "split" : "none",
          )}
          onClose={() => setSelected(null)}
        />
      )}
      {unsupported && (
        <p className="absolute inset-x-4 top-1/2 -translate-y-1/2 text-center">
          This browser can’t show the map. Try a recent version of Safari, Chrome, Firefox or
          Edge.
        </p>
      )}
    </div>
  );
}

/**
 * A tap on a numbered circle zooms in to split it up. A tap on a dot opens its card
 * (the nearest dot, if several are close together). A tap anywhere else closes it.
 */
function handleTap(
  map: MapLibreMap,
  event: MapMouseEvent,
  setSelected: (place: PlaceProperties | null) => void,
) {
  if (!map.getLayer(PLACE_LAYERS.points)) return;

  const { x, y } = event.point;
  const features = map.queryRenderedFeatures(
    [
      [x - TAP_SLOP, y - TAP_SLOP],
      [x + TAP_SLOP, y + TAP_SLOP],
    ],
    { layers: [PLACE_LAYERS.points, PLACE_LAYERS.clusters] },
  );

  const distance = (coordinates: [number, number]) => {
    const point = map.project(coordinates);
    return Math.hypot(point.x - x, point.y - y);
  };
  const nearest = features
    .filter((feature) => feature.geometry.type === "Point")
    .map((feature) => ({
      feature,
      coordinates: (feature.geometry as GeoJSON.Point).coordinates as [number, number],
    }))
    .sort((a, b) => distance(a.coordinates) - distance(b.coordinates))[0];

  if (!nearest) {
    setSelected(null);
    return;
  }

  const { feature, coordinates } = nearest;
  if (feature.properties.cluster_id !== undefined) {
    const source = map.getSource<GeoJSONSource>(PLACES_SOURCE);
    source?.getClusterExpansionZoom(feature.properties.cluster_id).then((zoom) => {
      map.easeTo({ center: coordinates, zoom });
    });
    return;
  }

  setSelected(feature.properties as PlaceProperties);
}
