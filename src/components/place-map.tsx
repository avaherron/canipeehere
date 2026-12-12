"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  INITIAL_ZOOM,
  MAP_STYLE_URL,
  OSM_CREDIT,
  ROGERS_CENTER,
  swapBasemapCredits,
} from "@/lib/map";

// Turbopack sees `new URL(..., import.meta.url)`, copies the file into the build
// output, and rewrites this to the served URL.
const WORKER_URL = new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href;

/**
 * Full-bleed map. MapLibre only runs in the browser, so it is loaded after the
 * page appears; until then the container shows the ground colour.
 */
export function PlaceMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [unsupported, setUnsupported] = useState(false);

  useEffect(() => {
    let map: MapLibreMap | undefined;
    let cancelled = false;

    import("maplibre-gl").then(({ Map, NavigationControl, setWorkerUrl }) => {
      const container = containerRef.current;
      if (cancelled || !container) return;

      // MapLibre does its heavy lifting in a background worker script. After bundling it
      // can't find that file by itself, so we point it at the copy the build ships.
      setWorkerUrl(WORKER_URL);

      try {
        map = new Map({
          container,
          style: MAP_STYLE_URL,
          transformStyle: swapBasemapCredits,
          center: ROGERS_CENTER,
          zoom: INITIAL_ZOOM,
          // Keep the credit expanded so it is always visible, as OSM asks.
          attributionControl: { compact: false, customAttribution: OSM_CREDIT },
        });
      } catch {
        // MapLibre needs WebGL; a few old or locked-down browsers lack it.
        setUnsupported(true);
        return;
      }

      map.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    });

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, []);

  return (
    <div className="absolute inset-0">
      <div
        ref={containerRef}
        className="h-full w-full"
        role="region"
        aria-label="Map of Northwest Arkansas"
      />
      {unsupported && (
        <p className="absolute inset-x-4 top-1/2 -translate-y-1/2 text-center">
          This browser can’t show the map. Try a recent version of Safari, Chrome, Firefox or
          Edge.
        </p>
      )}
    </div>
  );
}
