import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Notice } from "@/components/narrow-page";
import { getDb } from "@/db";
import { reviews } from "@/db/schema";
import { getCurrentUser, signInAvailability } from "@/lib/auth/server";
import { ALL_FACTS, type FactKey } from "@/lib/facts";
import { answerToField } from "@/lib/review-form";
import { answerColumns, getPlace, parsePlaceId } from "../place-data";
import { deleteMyReview, saveReview } from "./actions";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Add what you know", robots: { index: false } };

export default function ReportPage({ params }: PageProps<"/places/[id]/report">) {
  return (
    <main className="mx-auto max-w-xl px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <Suspense fallback={<div className="mt-10 h-96 animate-pulse rounded-2xl bg-ink/5" aria-busy="true" />}>
        {params.then(({ id }) => (
          <ReportStep id={id} />
        ))}
      </Suspense>
    </main>
  );
}

async function ReportStep({ id }: { id: string }) {
  const placeId = parsePlaceId(id);
  const data = placeId ? await getPlace(placeId) : null;
  if (!placeId || !data) notFound();

  const back = (
    <Link href={`/places/${placeId}`} className="inline-flex items-center gap-1 py-2 text-sm font-medium text-accent">
      <span aria-hidden="true">←</span> {data.place.name}
    </Link>
  );

  if (!signInAvailability().ok) {
    return (
      <>
        {back}
        <div className="mt-6">
          <Notice>Adding facts works on the live site only.</Notice>
        </div>
      </>
    );
  }

  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=/places/${placeId}/report`);

  // The person's own earlier answers, to start from.
  const [existing] = await getDb()
    .select(answerColumns)
    .from(reviews)
    .where(and(eq(reviews.userId, user.id), eq(reviews.placeId, placeId)));
  const initial = Object.fromEntries(
    ALL_FACTS.map((fact) => [fact.key, answerToField(fact, existing?.[fact.key])]),
  ) as Record<FactKey, string>;

  return (
    <>
      {back}
      <h1 className="mt-4 text-3xl leading-tight font-semibold tracking-tight">
        {existing ? "Update your answers" : "Add what you know"}
      </h1>
      <p className="mt-1 text-ink/75">
        {data.place.name}
        {data.place.address && ` · ${data.place.address}`}
      </p>
      <p className="mt-4 text-sm">
        Answer what you know about the restrooms here, and choose “Not sure” for anything you didn’t check. Your
        answers are combined with other people’s and never shown with your email.
      </p>

      <ReportForm
        // Next.js keeps visited pages alive for instant Back. Keying the form by the saved
        // answers makes it start fresh whenever they've changed (after a save or delete).
        key={JSON.stringify(initial)}
        initial={initial}
        action={saveReview.bind(null, placeId)}
      />

      {existing && (
        <form action={deleteMyReview.bind(null, placeId)} className="mt-6 mb-10 text-center">
          <button type="submit" className="py-2 text-sm font-medium text-ink/75 underline underline-offset-2">
            Delete my answers for this place
          </button>
        </form>
      )}
      {!existing && <div className="mb-10" />}
    </>
  );
}
