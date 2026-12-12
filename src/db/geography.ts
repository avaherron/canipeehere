import { customType } from "drizzle-orm/pg-core";
import { parseEWKB } from "drizzle-orm/pg-core/columns/postgis_extension/utils";

/** A spot on the earth, in degrees. Longitude (east–west) comes first in all map code. */
export type LngLat = { lng: number; lat: number };

/**
 * PostGIS `geography(Point, 4326)`: a GPS-style point. Unlike `geometry`, distance
 * maths on `geography` is done on the globe and comes back in metres, which is
 * what "restrooms within 1 km" needs.
 *
 * Drizzle has no built-in geography column, so this teaches it how to write one
 * (as text PostGIS understands) and read one back (PostGIS returns binary hex).
 */
export const geographyPoint = customType<{ data: LngLat; driverData: string }>({
  dataType() {
    return "geography(Point,4326)";
  },
  toDriver({ lng, lat }) {
    return `SRID=4326;POINT(${lng} ${lat})`;
  },
  fromDriver(value) {
    const [lng, lat] = parseEWKB(value);
    return { lng, lat };
  },
});
