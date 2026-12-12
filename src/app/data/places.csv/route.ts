import { connection } from "next/server";
import { getPlaceList } from "@/app/places/places-data";
import { toCsv } from "@/lib/open-data";

/** /data/places.csv: every place and its combined restroom facts, for spreadsheets. */
export async function GET() {
  await connection();
  const csv = toCsv(await getPlaceList());
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="canipeehere-places.csv"',
      // Vercel's CDN keeps a copy for an hour.
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
