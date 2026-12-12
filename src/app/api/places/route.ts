import { connection } from "next/server";
import { getPlaceList } from "@/app/places/places-data";
import type { PlaceProperties } from "@/lib/places";

/**
 * Every place, as GeoJSON for the map, with how it stands on each filter so the
 * map can colour dots without asking again. Vercel's CDN keeps a copy for 10
 * minutes, so the database is asked at most every few minutes however many people
 * visit; new places and answers reach the map within about 10 minutes.
 */
export async function GET() {
  // Answer at request time only, so building the site never needs the database.
  await connection();
  const list = await getPlaceList();

  const geojson = {
    type: "FeatureCollection",
    features: list.map(({ lng, lat, address, id, name, category, needs, splits, reportCount }) => ({
      type: "Feature",
      id,
      geometry: { type: "Point", coordinates: [round(lng), round(lat)] },
      properties: {
        id,
        name,
        category,
        address: address ?? undefined,
        reportCount,
        needs,
        splits,
      } satisfies PlaceProperties,
    })),
  };

  return Response.json(geojson, {
    headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" },
  });
}

/** Six decimal places is about 10 cm: plenty, and keeps the response small. */
function round(degrees: number) {
  return Math.round(degrees * 1e6) / 1e6;
}
