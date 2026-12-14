"use client";

import Link from "next/link";
import { useState } from "react";
import { MatchLabel } from "@/components/match-label";
import { LocationButton, noPlacesNearText } from "@/components/near-me";
import { Notice } from "@/components/narrow-page";
import { distanceMetres, formatMiles, NEARBY_METRES } from "@/lib/geo";
import { findMyLocation, forgetMyLocation, useMyLocation } from "@/lib/my-location";
import { compareMatchStrength, type Match } from "@/lib/needs";
import { categoryLabel } from "@/lib/places";

/** One place in the list, as the server prepared it. */
export type ListRow = {
  id: number;
  name: string;
  category: string;
  address: string | null;
  lng: number;
  lat: number;
  reportCount: number;
  /** How it fits the chosen filters, or null with none chosen. */
  match: Match | null;
};

/**
 * The list itself, in the order the server sorted it (A to Z, or best matches first).
 * "Nearest first" re-sorts it in the browser using the visitor's location, which
 * never leaves their device (src/lib/my-location.ts).
 */
export function PlaceRows({ rows, needCount }: { rows: ListRow[]; needCount: number }) {
  const myLocation = useMyLocation();
  const [error, setError] = useState<string | null>(null);
  const you = myLocation.status === "found" ? myLocation.position : null;

  const shown = rows.map((row) => ({ ...row, metres: you ? distanceMetres(you, row) : null }));
  if (you) shown.sort((a, b) => compareMatchStrength(a.match, b.match) || (a.metres ?? 0) - (b.metres ?? 0));
  const nearest = you && shown.length > 0 ? Math.min(...shown.map((row) => row.metres ?? Infinity)) : null;

  const byNeeds = `Sorted by how many of your ${needCount === 1 ? "need" : `${needCount} needs`} they meet`;
  const order = needCount === 0 ? (you ? "Sorted nearest first." : "Sorted A to Z.") : you ? `${byNeeds}, then nearest first.` : `${byNeeds}.`;

  const sortByDistance = async () => {
    setError(null);
    const result = await findMyLocation();
    if (result.status === "error") setError(result.message);
  };

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="text-sm text-ink/75" aria-live="polite">
          {order}
        </p>
        {you ? (
          <button
            type="button"
            onClick={forgetMyLocation}
            className="min-h-11 px-1 text-sm font-medium text-accent underline underline-offset-2"
          >
            Stop using my location
          </button>
        ) : (
          <LocationButton
            label="Nearest first"
            variant="list"
            finding={myLocation.status === "finding"}
            onClick={sortByDistance}
          />
        )}
      </div>
      {error && (
        <div className="mt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
      {nearest !== null && nearest > NEARBY_METRES && (
        <div className="mt-3">
          <Notice>{noPlacesNearText(nearest)}</Notice>
        </div>
      )}

      <ul className="mt-3 divide-y divide-ink/10 rounded-2xl bg-white ring-1 ring-ink/10">
        {shown.map((place) => (
          <li key={place.id}>
            <Link href={`/places/${place.id}`} className="block px-4 py-3 hover:bg-ink/5">
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{place.name}</span>
                {place.metres !== null && (
                  <span className="shrink-0 text-sm text-ink/75">
                    {formatMiles(place.metres)}
                    <span className="sr-only"> away</span>
                  </span>
                )}
              </span>
              <span className="block text-sm text-ink/75">
                {categoryLabel(place.category)}
                {place.address && ` · ${place.address}`}
              </span>
              {place.match ? (
                <MatchLabel match={place.match} />
              ) : (
                <span className="mt-0.5 block text-sm">
                  {place.reportCount === 0
                    ? "No reports yet"
                    : place.reportCount === 1
                      ? "1 report"
                      : `${place.reportCount} reports`}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
