import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { describeCombined, isShown, type Combined } from "@/lib/combine-facts";
import { FACT_SECTIONS, type Fact } from "@/lib/facts";
import { categoryLabel } from "@/lib/places";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { reviews } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/server";
import { lawNoteFor, type LawNote } from "@/lib/restroom-laws";
import { getPlace, parsePlaceId } from "./place-data";

export async function generateMetadata({ params }: PageProps<"/places/[id]">): Promise<Metadata> {
  const id = parsePlaceId((await params).id);
  const data = id ? await getPlace(id) : null;
  if (!data) return { title: "Place not found" };

  const { name, address } = data.place;
  return {
    title: `${name} restrooms`,
    description: `Restroom facts for ${name}${address ? `, ${address}` : ""}: access, layout, accessibility and amenities.`,
  };
}

/**
 * A place's restroom facts. The page frame is ready instantly; the facts load
 * on request (so building the site never needs the database) and are cached.
 */
export default function PlacePage({ params }: PageProps<"/places/[id]">) {
  return (
    <main className="mx-auto max-w-xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))]">
      <Link href="/" className="inline-flex items-center gap-1 py-2 text-sm font-medium text-accent">
        <span aria-hidden="true">←</span> Back to map
      </Link>
      <Suspense fallback={<PlaceSkeleton />}>
        {params.then(({ id }) => (
          <PlaceDetails id={id} />
        ))}
      </Suspense>
    </main>
  );
}

async function PlaceDetails({ id }: { id: string }) {
  const placeId = parsePlaceId(id);
  const data = placeId ? await getPlace(placeId) : null;
  if (!data) notFound();

  const { place, facts, reportCount } = data;

  return (
    <article>
      <header className="mt-4">
        <p className="text-sm font-medium text-accent">{categoryLabel(place.category)}</p>
        <h1 className="mt-1 text-3xl leading-tight font-semibold tracking-tight">{place.name}</h1>
        {place.address && <p className="mt-1 text-ink/75">{place.address}</p>}
      </header>

      <section aria-labelledby="facts-heading" className="mt-8">
        <h2 id="facts-heading" className="text-xl font-semibold">
          Restroom facts
        </h2>
        <p className="mt-1 text-sm text-ink/75">
          {reportCount === 0
            ? "No one has reported on these restrooms yet."
            : `Based on ${reportCount === 1 ? "1 report" : `${reportCount} reports`}.`}
        </p>
        <Suspense fallback={<div className="mt-4 h-14" />}>
          <Contribute placeId={place.id} />
        </Suspense>

        {FACT_SECTIONS.map((section) => {
          const shown = section.facts.filter((fact) => isShown(fact, facts));
          return (
            <section key={section.title} className="mt-6">
              <h3 className="text-base font-semibold">{section.title}</h3>
              <dl className="mt-2 divide-y divide-ink/10 rounded-2xl bg-white ring-1 ring-ink/10">
                {shown.map((fact) => (
                  <FactRow key={fact.key} fact={fact} combined={facts[fact.key]} />
                ))}
              </dl>
            </section>
          );
        })}
      </section>

      <LawNoteSection note={lawNoteFor()} />

      <footer className="mt-10 border-t border-ink/10 pt-4 text-sm text-ink/75">
        Name and address from ©{" "}
        <a href="https://www.openstreetmap.org/copyright" className="underline underline-offset-2">
          OpenStreetMap contributors
        </a>
        .
        {place.osmId && (
          <>
            {" "}
            Something wrong?{" "}
            <a
              href={`https://www.openstreetmap.org/${place.osmId}`}
              className="underline underline-offset-2"
            >
              Fix it on OpenStreetMap
            </a>
            .
          </>
        )}{" "}
        Closed, or something else is wrong?{" "}
        <Link href={`/feedback?place=${place.id}&topic=wrong_place`} className="underline underline-offset-2">
          Tell us
        </Link>
        .
      </footer>
    </article>
  );
}

/**
 * The invitation to report. Reads the sign-in cookie, so it streams in on its own
 * and the cached facts above don't wait for it.
 */
async function Contribute({ placeId }: { placeId: number }) {
  const user = await getCurrentUser();
  const reported = user
    ? (
        await getDb()
          .select({ id: reviews.id })
          .from(reviews)
          .where(and(eq(reviews.userId, user.id), eq(reviews.placeId, placeId)))
      ).length > 0
    : false;

  const formPath = `/places/${placeId}/report`;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent/10 px-4 py-3 text-sm">
      <span>{reported ? "You’ve added facts for this place." : "Been to these restrooms?"}</span>
      <Link
        href={user ? formPath : `/sign-in?next=${formPath}`}
        className="inline-flex min-h-11 items-center rounded-xl bg-accent px-4 font-semibold text-white"
      >
        {reported ? "Update your answers" : user ? "Add what you know" : "Sign in to add what you know"}
      </Link>
    </div>
  );
}

function FactRow({ fact, combined }: { fact: Fact; combined: Combined }) {
  const { text, detail } = describeCombined(fact, combined);
  const reported = combined.status !== "none";

  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-3">
      <dt className="min-w-0 flex-1 text-sm">{fact.question}</dt>
      {/* Capped so a long answer can't squeeze the question into a sliver. */}
      <dd className="max-w-[55%] text-right">
        <span className={reported ? "font-semibold" : "text-sm text-ink/75"}>{text}</span>
        {detail && <span className="block text-xs text-ink/75">{detail}</span>}
      </dd>
    </div>
  );
}

function LawNoteSection({ note }: { note: LawNote }) {
  return (
    <section aria-labelledby="law-heading" className="mt-10 rounded-2xl bg-white p-4 ring-1 ring-ink/10">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="law-heading" className="text-base font-semibold">
          Restroom laws in {note.region}
        </h2>
        {note.placeholder && (
          <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs font-medium">Placeholder</span>
        )}
      </div>
      <p className="mt-2 text-sm">{note.summary}</p>
      <p className="mt-2 text-sm">
        {note.source ? (
          <a href={note.source.url} className="font-medium text-accent underline underline-offset-2">
            {note.source.label}
          </a>
        ) : (
          <span className="text-ink/75">Official source: link to come.</span>
        )}
      </p>
    </section>
  );
}

function PlaceSkeleton() {
  return (
    <div className="mt-4 animate-pulse motion-reduce:animate-none" aria-busy="true">
      <span className="sr-only">Loading restroom facts…</span>
      <div aria-hidden="true">
        <div className="h-4 w-24 rounded bg-ink/10" />
        <div className="mt-2 h-8 w-3/4 rounded bg-ink/10" />
        <div className="mt-2 h-4 w-1/2 rounded bg-ink/10" />
        <div className="mt-10 h-40 rounded-2xl bg-ink/5" />
        <div className="mt-6 h-40 rounded-2xl bg-ink/5" />
      </div>
    </div>
  );
}
