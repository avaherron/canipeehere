/**
 * "Near me": the visitor's location, held only in this browser tab's memory.
 *
 * Privacy rules (product decision 2, privacy guardrails):
 * 1. Asked for only when someone taps Near me, never on page load.
 * 2. Never sent to the server, never stored (no cookies, no localStorage), never put
 *    in the address. It's gone when the tab is closed or reloaded, or on "Stop using
 *    my location".
 * 3. The map and the list share it, so using Near me on one carries over to the
 *    other during the same visit.
 *
 * Browser-only: import it from client components.
 */
import { useSyncExternalStore } from "react";
import type { LngLat } from "./geo";

export type MyLocation =
  | { status: "off" }
  | { status: "finding" }
  | { status: "found"; position: LngLat; /** In metres (95% confidence). */ accuracy: number };

/** What findMyLocation gives back: the location, or why it couldn't be found, in plain words. */
export type LocationResult = Extract<MyLocation, { status: "found" }> | { status: "error"; message: string };

const OFF: MyLocation = { status: "off" };

let current: MyLocation = OFF;
let pending: Promise<LocationResult> | null = null;
/** Whether Near me has found the visitor since this page loaded (see map-hash.ts). */
let usedThisVisit = false;
const listeners = new Set<() => void>();

function set(next: MyLocation) {
  current = next;
  for (const listener of listeners) listener();
}

/**
 * Asks the browser where the visitor is. The first time, the browser asks them for
 * permission. If it fails, the earlier state (off, or a previous location) stays,
 * and the caller shows the error.
 */
export function findMyLocation(): Promise<LocationResult> {
  if (pending) return pending;
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    return Promise.resolve({ status: "error", message: "This browser can’t share your location." });
  }

  const before = current;
  set({ status: "finding" });
  pending = new Promise<LocationResult>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        usedThisVisit = true;
        resolve({ status: "found", position: { lng: coords.longitude, lat: coords.latitude }, accuracy: coords.accuracy });
      },
      (error) => resolve({ status: "error", message: locationErrorMessage(error.code) }),
      // A location up to a minute old is fine; give up after 20 seconds.
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 20_000 },
    );
  }).then((result) => {
    pending = null;
    set(result.status === "found" ? result : before);
    return result;
  });
  return pending;
}

/** Forgets the location. Near me can be used again afterwards. */
export function forgetMyLocation() {
  set(OFF);
}

/** The current location state, updating when it changes. Always "off" on the server. */
export function useMyLocation(): MyLocation {
  return useSyncExternalStore(subscribe, () => current, () => OFF);
}

/** True once Near me has found the visitor during this visit, even if they later stop it. */
export function hasUsedMyLocation(): boolean {
  return usedThisVisit;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Plain words for the browser's error codes (GeolocationPositionError.code). */
export function locationErrorMessage(code: number): string {
  switch (code) {
    case 1: // PERMISSION_DENIED
      return "Your browser isn’t sharing your location with this site. To use Near me, allow location for this site in your browser’s settings, then try again.";
    case 3: // TIMEOUT
      return "Finding your location took too long. Try again.";
    default: // POSITION_UNAVAILABLE
      return "Couldn’t work out where you are. Try again in a moment.";
  }
}
