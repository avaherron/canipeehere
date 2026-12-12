import "server-only";
import { eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db";
import { places, reviews } from "@/db/schema";
import { PLACES_TAG } from "@/lib/cache-tags";

/**
 * Every place, A to Z, with how many people have reported on it. Cached, and
 * refreshed at once when someone saves answers (see refreshPlace). New places from
 * an import show up within about 10 minutes, like the map.
 */
export async function getPlaceList() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 86_400 });
  cacheTag(PLACES_TAG);

  return getDb()
    .select({
      id: places.id,
      name: places.name,
      category: places.category,
      address: places.address,
      reportCount: sql<number>`count(${reviews.id})::int`,
    })
    .from(places)
    .leftJoin(reviews, eq(reviews.placeId, places.id))
    .groupBy(places.id)
    .orderBy(sql`lower(${places.name})`, places.id);
}
