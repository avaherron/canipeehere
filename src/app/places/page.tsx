import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { categoryLabel } from "@/lib/places";
import { getPlaceList } from "./places-data";

export const metadata: Metadata = {
  title: "All places",
  description: "Every place on the Can I Pee Here? map, A to Z, with its restroom facts.",
};

/**
 * Every place as a plain list: the map's companion for keyboard and screen-reader
 * users, and for anyone who'd rather scroll than pan.
 */
export default function PlacesPage() {
  return (
    <main className="mx-auto max-w-xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))]">
      <Link href="/" className="inline-flex items-center gap-1 py-2 text-sm font-medium text-accent">
        <span aria-hidden="true">←</span> Map
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">All places</h1>
      <Suspense fallback={<ListSkeleton />}>
        <PlaceList />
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

async function PlaceList() {
  // Read the list when someone visits, never while building the site.
  await connection();
  const list = await getPlaceList();

  return (
    <>
      <p className="mt-1 text-ink/75">
        {list.length === 1 ? "1 place" : `${list.length} places`}, A to Z.
      </p>
      <ul className="mt-6 divide-y divide-ink/10 rounded-2xl bg-white ring-1 ring-ink/10">
        {list.map((place) => (
          <li key={place.id}>
            <Link href={`/places/${place.id}`} className="block px-4 py-3 hover:bg-ink/5">
              <span className="block font-semibold">{place.name}</span>
              <span className="block text-sm text-ink/75">
                {categoryLabel(place.category)}
                {place.address && ` · ${place.address}`}
              </span>
              <span className="mt-0.5 block text-sm">
                {place.reportCount === 0
                  ? "No reports yet"
                  : place.reportCount === 1
                    ? "1 report"
                    : `${place.reportCount} reports`}
              </span>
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
