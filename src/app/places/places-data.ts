import "server-only";
import { sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db";
import { places, reviews } from "@/db/schema";
import { PLACES_TAG } from "@/lib/cache-tags";
import { combineReviews, type ReviewAnswers } from "@/lib/combine-facts";
import { encodeNeeds, NEEDS } from "@/lib/needs";
import { answerColumns } from "./[id]/place-data";

export type ListedPlace = Awaited<ReturnType<typeof getPlaceList>>[number];

/**
 * Every place, A to Z, with its location, how many people reported on it, and how
 * it stands on each filter (see src/lib/needs.ts). Used by the list page and by
 * /api/places for the map.
 *
 * Cached, and refreshed at once when someone saves answers (refreshPlace). New
 * places from an import show up within about 10 minutes.
 *
 * It reads every review to combine them. That's fine at pilot scale (hundreds of
 * places); with tens of thousands of reviews, keep combined results in a table instead.
 */
export async function getPlaceList() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 86_400 });
  cacheTag(PLACES_TAG);

  const db = getDb();
  const [placeRows, answerRows] = await db.batch([
    db
      .select({
        id: places.id,
        osmId: places.osmId,
        name: places.name,
        category: places.category,
        address: places.address,
        lng: sql<number>`ST_X(${places.location}::geometry)`,
        lat: sql<number>`ST_Y(${places.location}::geometry)`,
      })
      .from(places)
      .orderBy(sql`lower(${places.name})`, places.id),
    db.select({ placeId: reviews.placeId, ...answerColumns }).from(reviews),
  ]);

  const byPlace = new Map<number, ReviewAnswers[]>();
  for (const { placeId, ...answers } of answerRows) {
    byPlace.set(placeId, [...(byPlace.get(placeId) ?? []), answers as ReviewAnswers]);
  }

  return placeRows.map((place) => {
    const answers = byPlace.get(place.id) ?? [];
    const facts = combineReviews(answers);
    return {
      ...place,
      reportCount: answers.length,
      /** Every question's combined answer (see combine-facts.ts). */
      facts,
      /** One letter per need: y met, n not met, ? unknown (see encodeNeeds). */
      needs: encodeNeeds(facts),
      /** One letter per need: s where reports differ, - otherwise. */
      splits: NEEDS.map((need) => (facts[need.fact].status === "split" ? "s" : "-")).join(""),
    };
  });
}
