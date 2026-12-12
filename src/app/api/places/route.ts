import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { getDb } from "@/db";
import { places } from "@/db/schema";
import type { PlaceProperties } from "@/lib/places";

/**
 * Every place, as GeoJSON for the map. Vercel's CDN keeps a copy for 10 minutes,
 * so the database is asked at most every few minutes however many people visit.
 * After an import, new places show up within about 10 minutes.
 */
export async function GET() {
  // Answer at request time only, so building the site never needs the database.
  await connection();

  const rows = await getDb()
    .select({
      id: places.id,
      name: places.name,
      category: places.category,
      address: places.address,
      lng: sql<number>`ST_X(${places.location}::geometry)`,
      lat: sql<number>`ST_Y(${places.location}::geometry)`,
    })
    .from(places);

  const geojson = {
    type: "FeatureCollection",
    features: rows.map(({ lng, lat, address, ...place }) => ({
      type: "Feature",
      id: place.id,
      geometry: { type: "Point", coordinates: [round(lng), round(lat)] },
      properties: { ...place, address: address ?? undefined } satisfies PlaceProperties,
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
