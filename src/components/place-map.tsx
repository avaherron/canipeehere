"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { GeoJSONSource, Map as MapLibreMap, MapMouseEvent, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { LocationButton, noPlacesNearText } from "@/components/near-me";
import { PlaceCard } from "@/components/place-card";
import { byDistance, NEARBY_METRES, type LngLat } from "@/lib/geo";
import {
  INITIAL_ZOOM,
  MAP_STYLE_URL,
  OSM_CREDIT,
  START_AREA_NAME,
  START_CENTER,
  swapBasemapCredits,
} from "@/lib/map";
import { formatMapHash, parseMapHash, type MapView } from "@/lib/map-hash";
import { findMyLocation, hasUsedMyLocation, useMyLocation } from "@/lib/my-location";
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

/** Near me shows you and up to this many of the nearest places. */
const NEAREST_SHOWN = 3;

/**
 * The exact view when the map last moved, kept in memory for this visit. Next.js
 * rebuilds the map when you come Back to it; after Near me the address only holds a
 * rounded position (map-hash.ts), so this puts the view back exactly instead.
 */
let lastView: { view: MapView; hash: string } | null = null;

/** A message over the map, with an optional button (like "Show Fort Smith"). */
type MapNotice = { text: string; tone: "info" | "error"; action?: { label: string; run: () => void } };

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
  // Where the Near me button goes: a slot among the map's own controls, above the zoom buttons.
  const [controlSlot, setControlSlot] = useState<HTMLElement | null>(null);
  const [notice, setNotice] = useState<MapNotice | null>(null);
  const myLocation = useMyLocation();
  const markerRef = useRef<Marker | null>(null);
  const markerClassRef = useRef<typeof Marker | null>(null);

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

    let hashTimer: ReturnType<typeof setTimeout> | undefined;

    import("maplibre-gl").then(({ Map, Marker, NavigationControl, setWorkerUrl }) => {
      const container = containerRef.current;
      if (cancelled || !container) return;

      // MapLibre does its heavy lifting in a background worker script. After bundling it
      // can't find that file by itself, so we point it at the copy the build ships.
      setWorkerUrl(WORKER_URL);

      // Open where the address says (#zoom/lat/lng), or on Fort Smith.
      const start = startingView();

      let map: MapLibreMap;
      try {
        map = new Map({
          container,
          style: MAP_STYLE_URL,
          transformStyle: swapBasemapCredits,
          center: start ? [start.lng, start.lat] : START_CENTER,
          zoom: start?.zoom ?? INITIAL_ZOOM,
          bearing: start?.bearing ?? 0,
          pitch: start?.pitch ?? 0,
          // We keep the position in the address ourselves (below), to round it after Near me.
          hash: false,
          // Keep the credit expanded so it is always visible, as OSM asks.
          attributionControl: { compact: false, customAttribution: OSM_CREDIT },
        });
      } catch {
        // MapLibre needs WebGL; a few old or locked-down browsers lack it.
        setUnsupported(true);
        return;
      }
      mapRef.current = map;
      markerClassRef.current = Marker;

      // Keep the map's position in the address (#zoom/lat/lng), so a reload or bookmark
      // reopens the same view. Nothing is stored or sent anywhere. Safari allows only
      // 100 address changes per 30 seconds, so changes are spaced out.
      let lastWrite = 0;
      const writeHash = () => {
        if (cancelled) return;
        lastWrite = Date.now();
        const center = map.getCenter();
        const view = { zoom: map.getZoom(), lat: center.lat, lng: center.lng, bearing: map.getBearing(), pitch: map.getPitch() };
        const hash = formatMapHash(view, { coarse: hasUsedMyLocation() });
        lastView = { view, hash };
        if (window.location.hash !== hash) {
          const { pathname, search } = window.location;
          window.history.replaceState(window.history.state, "", `${pathname}${search}${hash}`);
        }
      };
      map.on("moveend", () => {
        clearTimeout(hashTimer);
        hashTimer = setTimeout(writeHash, Math.max(0, 300 - (Date.now() - lastWrite)));
      });

      map.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
      // Controls in a bottom corner stack upwards, so this sits above the zoom buttons.
      const slot = document.createElement("div");
      slot.className = "maplibregl-ctrl";
      map.addControl({ onAdd: () => slot, onRemove: () => slot.remove() }, "bottom-right");
      setControlSlot(slot);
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

    // Someone edited the #zoom/lat/lng part of the address by hand.
    const followAddress = () => {
      const view = parseMapHash(window.location.hash);
      if (view) mapRef.current?.jumpTo({ center: [view.lng, view.lat], zoom: view.zoom, bearing: view.bearing, pitch: view.pitch });
    };
    window.addEventListener("hashchange", followAddress);

    return () => {
      cancelled = true;
      clearTimeout(hashTimer);
      window.removeEventListener("hashchange", followAddress);
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  // Show a dot where the visitor is, while Near me knows. It's forgotten on reload.
  const position = myLocation.status === "found" ? myLocation.position : null;
  useEffect(() => {
    const map = mapRef.current;
    const Marker = markerClassRef.current;
    if (!map || !Marker || !position) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      const dot = document.createElement("div");
      dot.className = "maplibregl-user-location-dot";
      dot.setAttribute("role", "img");
      dot.setAttribute("aria-label", "Your location");
      markerRef.current = new Marker({ element: dot });
    }
    markerRef.current.setLngLat([position.lng, position.lat]).addTo(map);
    // controlSlot changes whenever a new map is ready, so the dot is added to it.
  }, [position, controlSlot]);

  /** Near me: find the visitor, then show them with the nearest few places. */
  const showNearMe = async () => {
    setSelected(null);
    setNotice(null);
    const result = await findMyLocation();
    const map = mapRef.current;
    if (!map) return;
    if (result.status === "error") {
      setNotice({ text: result.message, tone: "error" });
      return;
    }

    const you = result.position;
    const places: LngLat[] = (dataRef.current?.features ?? []).map(({ geometry }) => ({
      lng: geometry.coordinates[0],
      lat: geometry.coordinates[1],
    }));
    const sorted = byDistance(places, you);
    const nearby = sorted.filter(({ metres }) => metres <= NEARBY_METRES).slice(0, NEAREST_SHOWN);

    if (nearby.length > 0) {
      const lngs = [you.lng, ...nearby.map(({ place }) => place.lng)];
      const lats = [you.lat, ...nearby.map(({ place }) => place.lat)];
      map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        // Leave room for the title card at the top and the buttons on the right.
        { padding: { top: 150, bottom: 50, left: 40, right: 80 }, maxZoom: 16 },
      );
    } else {
      map.easeTo({ center: [you.lng, you.lat], zoom: 12 });
      // Places haven't loaded (or failed to): just show where they are.
      if (places.length === 0) return;
      setNotice({
        text: noPlacesNearText(sorted[0]?.metres ?? null),
        tone: "info",
        action: {
          label: `Show ${START_AREA_NAME}`,
          run: () => {
            setNotice(null);
            map.easeTo({ center: START_CENTER, zoom: INITIAL_ZOOM });
          },
        },
      });
    }
  };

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
      {controlSlot &&
        createPortal(
          <LocationButton
            label="Near me"
            variant="map"
            finding={myLocation.status === "finding"}
            onClick={showNearMe}
          />,
          controlSlot,
        )}
      {notice && !selected && <NoticeCard notice={notice} onClose={() => setNotice(null)} />}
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

/** Where the map should open: the exact view from earlier in this visit, or the address's. */
function startingView(): MapView | null {
  const { hash } = window.location;
  if (lastView && lastView.hash === hash) return lastView.view;
  return parseMapHash(hash);
}

/** A message in the card's spot at the bottom of the map: Near me errors, or "No places near you". */
function NoticeCard({ notice, onClose }: { notice: MapNotice; onClose: () => void }) {
  return (
    <div
      role={notice.tone === "error" ? "alert" : "status"}
      className="absolute inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+2.25rem)] z-10 flex items-start gap-3 rounded-2xl bg-ground p-4 shadow-lg ring-1 ring-ink/10 sm:right-auto sm:w-96"
    >
      <div className="min-w-0 flex-1">
        <p className={`text-sm ${notice.tone === "error" ? "text-near-miss" : ""}`}>{notice.text}</p>
        {notice.action && (
          <button
            type="button"
            onClick={notice.action.run}
            className="mt-2 inline-flex items-center gap-1 py-1 text-sm font-medium text-accent"
          >
            {notice.action.label} <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="-mt-1 -mr-1 flex size-9 shrink-0 items-center justify-center rounded-full text-ink/75 hover:bg-ink/5 hover:text-ink"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M5 5l10 10M15 5L5 15" />
        </svg>
      </button>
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
