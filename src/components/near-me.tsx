"use client";

import { formatMiles } from "@/lib/geo";
import { START_AREA_NAME } from "@/lib/map";

/**
 * The location button: "Near me" on the map, "Nearest first" on the list. Tapping
 * it is the only thing that asks for the visitor's location (src/lib/my-location.ts).
 */
export function LocationButton({
  label,
  finding,
  onClick,
  variant,
}: {
  label: string;
  finding: boolean;
  onClick: () => void;
  variant: "map" | "list";
}) {
  const look =
    variant === "map"
      ? "rounded-full bg-ground px-4 text-ink shadow-md ring-1 ring-ink/15 hover:bg-white"
      : "rounded-xl border border-accent/40 bg-white px-3 text-accent hover:bg-accent/5";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={finding}
      aria-busy={finding}
      className={`inline-flex min-h-11 items-center gap-2 text-sm font-semibold disabled:cursor-wait ${look}`}
    >
      <LocationIcon />
      {finding ? "Finding you…" : label}
    </button>
  );
}

/** A navigation arrow, the usual sign for "my location". */
function LocationIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0 text-accent" fill="currentColor">
      <path d="M21.4 2.6a.9.9 0 0 0-1-.2L3 9.6a.9.9 0 0 0 .1 1.7l7.2 2.4 2.4 7.2a.9.9 0 0 0 1.7.1l7.2-17.4a.9.9 0 0 0-.2-1z" />
    </svg>
  );
}

/** What to say when the nearest place is too far away to be "near". */
export function noPlacesNearText(nearestMetres: number | null): string {
  const distance = nearestMetres === null ? "" : `, about ${formatMiles(nearestMetres).replace("Under ", "")} away`;
  return `No places near you yet. We’re starting with ${START_AREA_NAME} restaurants${distance}.`;
}
