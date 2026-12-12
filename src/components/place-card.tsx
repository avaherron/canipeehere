import Link from "next/link";
import { MatchLabel } from "@/components/match-label";
import type { Match } from "@/lib/needs";
import { categoryLabel, type PlaceProperties } from "@/lib/places";

/**
 * The card that opens when you tap a place: what OpenStreetMap told us, and a
 * link to the place page with its restroom facts.
 */
export function PlaceCard({
  place,
  match,
  onClose,
}: {
  place: PlaceProperties;
  /** How it fits the chosen filters, or null when none are chosen. */
  match: Match | null;
  onClose: () => void;
}) {
  return (
    <section
      aria-label={place.name}
      className="absolute inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+2.25rem)] z-10 rounded-2xl bg-ground p-4 shadow-lg ring-1 ring-ink/10 sm:right-auto sm:w-96"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg leading-snug font-semibold">{place.name}</h2>
          <p className="text-sm text-ink/75">
            {categoryLabel(place.category)}
            {place.address && ` · ${place.address}`}
          </p>
          {match ? (
            <MatchLabel match={match} />
          ) : (
            <p className="text-sm">
              {place.reportCount === 0
                ? "No reports yet"
                : place.reportCount === 1
                  ? "1 report"
                  : `${place.reportCount} reports`}
            </p>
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
      <Link
        href={`/places/${place.id}`}
        className="mt-3 inline-flex items-center gap-1 py-1 text-sm font-medium text-accent"
      >
        Restroom facts <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
