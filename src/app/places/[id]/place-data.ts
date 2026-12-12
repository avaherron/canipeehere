import "server-only";
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db";
import { places, reviews } from "@/db/schema";
import { combineReviews, type ReviewAnswers } from "@/lib/combine-facts";
import { ALL_FACTS } from "@/lib/facts";

/** Cache tag for one place's page. Saving a review should call updateTag(placeTag(id)). */
export const placeTag = (id: number) => `place-${id}`;

/** "42" → 42. Anything that isn't a valid place id → null (the page shows "not found"). */
export function parsePlaceId(param: string): number | null {
  if (!/^[1-9]\d{0,9}$/.test(param)) return null;
  const id = Number(param);
  return id <= 2_147_483_647 ? id : null;
}

/** Only the answer columns, keyed like the questions in facts.ts. Used by the place page and the form. */
export const answerColumns = Object.fromEntries(ALL_FACTS.map((fact) => [fact.key, reviews[fact.key]])) as {
  [K in (typeof ALL_FACTS)[number]["key"]]: (typeof reviews)[K];
};

/**
 * A place and its combined restroom facts. Cached for up to an hour, and tagged so
 * a new review can refresh it straight away.
 */
export async function getPlace(id: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(placeTag(id));

  const db = getDb();
  // One round trip to the database for both queries.
  const [placeRows, answerRows] = await db.batch([
    db
      .select({
        id: places.id,
        name: places.name,
        category: places.category,
        address: places.address,
        osmId: places.osmId,
      })
      .from(places)
      .where(eq(places.id, id)),
    db.select(answerColumns).from(reviews).where(eq(reviews.placeId, id)),
  ]);

  const place = placeRows[0];
  if (!place) return null;

  return {
    place,
    facts: combineReviews(answerRows as ReviewAnswers[]),
    reportCount: answerRows.length,
  };
}
