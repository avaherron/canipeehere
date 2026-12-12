import "server-only";
import { updateTag } from "next/cache";

/**
 * Names for cached data, so a change can refresh exactly what it affects.
 * Cached functions call `cacheTag(...)` with these; changes call `refreshPlace`.
 */

/** One place's page (its combined facts). */
export const placeTag = (id: number) => `place-${id}`;

/** Everything that lists many places (the list page, filters). */
export const PLACES_TAG = "places";

/**
 * Call after any change to a place's reviews, from a Server Action. The next view
 * of the place page and of the list shows the change straight away.
 */
export function refreshPlace(id: number) {
  updateTag(placeTag(id));
  updateTag(PLACES_TAG);
}
