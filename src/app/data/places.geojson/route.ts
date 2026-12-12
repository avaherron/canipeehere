import { connection } from "next/server";
import { getPlaceList } from "@/app/places/places-data";
import { toGeoJson } from "@/lib/open-data";

/** /data/places.geojson: every place and its combined restroom facts, for mapping tools. */
export async function GET() {
  await connection();
  return Response.json(toGeoJson(await getPlaceList()), {
    headers: {
      "Content-Type": "application/geo+json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="canipeehere-places.geojson"',
      // Vercel's CDN keeps a copy for an hour.
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
