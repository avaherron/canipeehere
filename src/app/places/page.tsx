import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { MatchLabel, NeedPill } from "@/components/match-label";
import { compareMatches, matchNeeds, NEEDS, needsQuery, parseNeeds, type Need } from "@/lib/needs";
import { categoryLabel } from "@/lib/places";
import { getPlaceList } from "./places-data";

export const metadata: Metadata = {
  title: "All places",
  description: "Every place on the Can I Pee Here? map, with its restroom facts. Filter by what you need.",
};

/**
 * Every place as a plain list: the map's companion for keyboard and screen-reader
 * users, and the place to filter by need. Filters live in the address
 * (?need=all-gender&need=changing-table), so a filtered list can be bookmarked.
 */
export default function PlacesPage({ searchParams }: PageProps<"/places">) {
  return (
    <main className="mx-auto max-w-xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))]">
      <Link href="/" className="inline-flex items-center gap-1 py-2 text-sm font-medium text-accent">
        <span aria-hidden="true">←</span> Map
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">All places</h1>
      <Suspense fallback={<ListSkeleton />}>
        {searchParams.then(({ need }) => (
          <PlaceList needs={parseNeeds(need)} />
        ))}
      </Suspense>
      <footer className="mt-10 border-t border-ink/10 pt-4 text-sm text-ink/75">
        Place names and addresses from ©{" "}
        <a href="https://www.openstreetmap.org/copyright" className="underline underline-offset-2">
          OpenStreetMap contributors
        </a>
        .
      </footer>
    </main>
  );
}

async function PlaceList({ needs }: { needs: Need[] }) {
  // Read the list when someone visits, never while building the site.
  await connection();
  const list = await getPlaceList();

  const rows = list.map((place) => ({
    ...place,
    match: matchNeeds(place.needs, needs, (need) => (place.splits[NEEDS.indexOf(need)] === "s" ? "split" : "none")),
  }));
  if (needs.length > 0) rows.sort(compareMatches);

  const count = rows.length === 1 ? "1 place" : `${rows.length} places`;
  const query = needsQuery(needs);

  return (
    <>
      <p className="mt-1 text-ink/75">
        {needs.length === 0
          ? `${count}, A to Z.`
          : `${count}, sorted by how many of your ${needs.length === 1 ? "need" : `${needs.length} needs`} they meet.`}
      </p>

      <details className="group mt-6 rounded-2xl bg-white ring-1 ring-ink/10">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between px-4 font-semibold">
          {needs.length === 0 ? "Filter by what you need" : `Filters (${needs.length})`}
          <span aria-hidden="true" className="text-ink/75 group-open:rotate-180">
            ▾
          </span>
        </summary>
        {/* A plain GET form: choosing needs just changes the address (bookmarkable). */}
        <form method="get" action="/places" className="border-t border-ink/10 px-4 pt-3 pb-4">
          <fieldset>
            <legend className="text-sm text-ink/75">Show places that have:</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {NEEDS.map((need) => (
                <NeedPill key={need.slug} value={need.slug} label={need.label} checked={needs.includes(need)} />
              ))}
            </div>
          </fieldset>
          <button
            type="submit"
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-accent px-4 font-semibold text-white"
          >
            Show matching places
          </button>
        </form>
      </details>

      {needs.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Chosen filters">
          {needs.map((need) => {
            const rest = needsQuery(needs.filter((other) => other !== need));
            return (
              <Link
                key={need.slug}
                href={rest ? `/places?${rest}` : "/places"}
                className="inline-flex min-h-9 items-center gap-1 rounded-full bg-accent/10 px-3 text-sm font-medium"
                aria-label={`Remove filter: ${need.label}`}
              >
                {need.label} <span aria-hidden="true">×</span>
              </Link>
            );
          })}
          <Link href="/places" className="px-1 text-sm font-medium text-accent underline underline-offset-2">
            Clear all
          </Link>
          <Link href={`/?${query}`} className="ml-auto px-1 text-sm font-medium text-accent underline underline-offset-2">
            Show on map
          </Link>
        </div>
      )}

      <ul className="mt-6 divide-y divide-ink/10 rounded-2xl bg-white ring-1 ring-ink/10">
        {rows.map((place) => (
          <li key={place.id}>
            <Link href={`/places/${place.id}`} className="block px-4 py-3 hover:bg-ink/5">
              <span className="block font-semibold">{place.name}</span>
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

function ListSkeleton() {
  return (
    <div aria-busy="true" className="mt-6 h-96 animate-pulse rounded-2xl bg-ink/5 motion-reduce:animate-none">
      <span className="sr-only">Loading places…</span>
    </div>
  );
}
