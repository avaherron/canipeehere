import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getPlaceList } from "@/app/places/places-data";
import { SITE_ORIGIN } from "@/lib/site";

/**
 * /sitemap.xml: the pages search engines should know about, so people searching
 * for a restaurant's restrooms can find its page. Built per request (from the
 * cached place list), never during the build.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const places = await getPlaceList();
  return [
    { url: `${SITE_ORIGIN}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_ORIGIN}/places`, changeFrequency: "daily", priority: 0.8 },
    { url: `${SITE_ORIGIN}/about`, changeFrequency: "monthly", priority: 0.3 },
    { url: `${SITE_ORIGIN}/data`, changeFrequency: "monthly", priority: 0.2 },
    ...places.map((place) => ({
      url: `${SITE_ORIGIN}/places/${place.id}`,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
