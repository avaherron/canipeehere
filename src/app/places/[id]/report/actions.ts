"use server";

import { and, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { places, reviews } from "@/db/schema";
import { REVIEW_SAVES_PER_USER_PER_DAY } from "@/lib/auth/config";
import { utcDay } from "@/lib/auth/crypto";
import { bumpCounter, endOfUtcDay, getCurrentUser, signInAvailability } from "@/lib/auth/server";
import { answeredCount, parseReviewForm } from "@/lib/review-form";
import { placeTag } from "../place-data";

export type SaveState = { errors: string[] } | null;

/**
 * Saves the signed-in person's answers for a place. Their earlier review, if any,
 * is deleted and replaced in the same transaction, including answers they've now
 * left as "Not sure" (owner's rule: one review per person per place).
 */
export async function saveReview(placeId: number, _previous: SaveState, formData: FormData): Promise<SaveState> {
  if (!signInAvailability().ok) return { errors: ["Saving answers works on the live site only."] };
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=/places/${placeId}/report`);

  const db = getDb();
  const [place] = await db.select({ id: places.id }).from(places).where(eq(places.id, placeId));
  if (!place) return { errors: ["We couldn’t find this place any more."] };

  const { values, errors } = parseReviewForm(formData);
  if (errors.length > 0) return { errors };
  if (answeredCount(values) === 0) {
    return { errors: ["Answer at least one question. To remove your answers, use “Delete my answers” below."] };
  }

  const now = new Date();
  const saves = await bumpCounter(`review-saves:${user.id}:${utcDay(now)}`, endOfUtcDay(now));
  if (saves > REVIEW_SAVES_PER_USER_PER_DAY) {
    return { errors: [`You can save answers ${REVIEW_SAVES_PER_USER_PER_DAY} times a day. Please try again tomorrow.`] };
  }

  const mine = and(eq(reviews.userId, user.id), eq(reviews.placeId, placeId));
  await db.batch([
    db.delete(reviews).where(mine),
    db.insert(reviews).values({ placeId, userId: user.id, ...(values as Partial<typeof reviews.$inferInsert>) }),
  ]);

  updateTag(placeTag(placeId));
  redirect(`/places/${placeId}`);
}

/** Deletes the signed-in person's answers for one place. */
export async function deleteMyReview(placeId: number) {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?next=/places/${placeId}/report`);

  await getDb()
    .delete(reviews)
    .where(and(eq(reviews.userId, user.id), eq(reviews.placeId, placeId)));
  updateTag(placeTag(placeId));
  redirect(`/places/${placeId}`);
}
