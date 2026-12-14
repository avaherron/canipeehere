import { count, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonClass, NarrowPage, Notice } from "@/components/narrow-page";
import { getDb } from "@/db";
import { feedback } from "@/db/schema";
import { getCurrentUser, signInAvailability } from "@/lib/auth/server";
import { isFeedbackTopic } from "@/lib/feedback";
import { getPlace, parsePlaceId } from "../places/[id]/place-data";
import { sendFeedback } from "./actions";
import { FeedbackForm } from "./feedback-form";

export const metadata: Metadata = { title: "Send feedback", robots: { index: false } };

/**
 * Feedback for the owner: a topic and a short message, signed-in only (to keep out
 * spam). Place pages link here with ?place=<id>&topic=wrong_place.
 */
export default function FeedbackPage({ searchParams }: PageProps<"/feedback">) {
  return (
    <NarrowPage>
      <h1 className="text-3xl font-semibold tracking-tight">Send feedback</h1>
      <p className="mt-2 text-ink/75">
        Tell us about a missing place, something that’s wrong, or a question you’d like the site to ask.
      </p>
      <Suspense fallback={<div className="mt-6 h-96 animate-pulse rounded-2xl bg-ink/5" aria-busy="true" />}>
        {searchParams.then(({ place, topic }) => (
          <FeedbackStep place={first(place)} topic={first(topic)} />
        ))}
      </Suspense>
    </NarrowPage>
  );
}

async function FeedbackStep({ place, topic }: { place?: string; topic?: string }) {
  const availability = signInAvailability();
  if (!availability.ok) {
    return (
      <div className="mt-6">
        <Notice>Sending feedback works on the live site only.</Notice>
      </div>
    );
  }

  const placeId = place ? parsePlaceId(place) : null;
  const about = placeId ? ((await getPlace(placeId))?.place ?? null) : null;
  const here = `/feedback${about ? `?place=${about.id}${isFeedbackTopic(topic) ? `&topic=${topic}` : ""}` : ""}`;

  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="mt-6 space-y-4">
        <p>Sending feedback needs a free account, so we can keep out spam. It only takes your email address.</p>
        <Link href={`/sign-in?next=${encodeURIComponent(here)}`} className={buttonClass}>
          Sign in to send feedback
        </Link>
      </div>
    );
  }

  // How many messages they've sent: changes after each one, so the form starts fresh
  // when they come back (Next.js otherwise keeps the old page, typing and all).
  const [{ sent }] = await getDb().select({ sent: count() }).from(feedback).where(eq(feedback.userId, user.id));

  return (
    <FeedbackForm
      key={sent}
      action={sendFeedback}
      place={about ? { id: about.id, name: about.name } : null}
      initialTopic={isFeedbackTopic(topic) ? topic : ""}
    />
  );
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
