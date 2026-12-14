"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { feedback, places } from "@/db/schema";
import { FEEDBACK_PER_USER_PER_DAY } from "@/lib/auth/config";
import { utcDay } from "@/lib/auth/crypto";
import { bumpCounter, endOfUtcDay, getCurrentUser, signInAvailability } from "@/lib/auth/server";
import { parseFeedbackForm } from "@/lib/feedback";

export type FeedbackState = { errors: string[] } | null;

/**
 * Saves a feedback message from the signed-in person. The text is cleaned first
 * (cleanFeedbackText) and saved as a query parameter, never as part of the SQL.
 * It's never logged.
 */
export async function sendFeedback(_previous: FeedbackState, formData: FormData): Promise<FeedbackState> {
  if (!signInAvailability().ok) return { errors: ["Sending feedback works on the live site only."] };
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent("/feedback")}`);

  const { values, errors } = parseFeedbackForm(formData);
  if (!values) return { errors };

  const now = new Date();
  const sent = await bumpCounter(`feedback:${user.id}:${utcDay(now)}`, endOfUtcDay(now));
  if (sent > FEEDBACK_PER_USER_PER_DAY) {
    return { errors: [`You can send ${FEEDBACK_PER_USER_PER_DAY} messages a day. Please try again tomorrow.`] };
  }

  const db = getDb();
  // Keep the place only if it exists.
  let placeId = values.placeId;
  if (placeId !== null) {
    const [place] = await db.select({ id: places.id }).from(places).where(eq(places.id, placeId));
    placeId = place?.id ?? null;
  }

  await db.insert(feedback).values({ userId: user.id, topic: values.topic, placeId, message: values.message });
  redirect("/feedback/sent");
}
