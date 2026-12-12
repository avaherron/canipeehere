/** What the map knows about each place. Sent by /api/places as GeoJSON. */
export type PlaceProperties = {
  id: number;
  name: string;
  category: string;
  /** Left out when OpenStreetMap has no street address. */
  address?: string;
  /** How many people have reported on it. */
  reportCount: number;
  /** One letter per filter in NEEDS order: y met, n not met, ? unknown (src/lib/needs.ts). */
  needs: string;
  /** One letter per filter: s where reports differ, - otherwise. */
  splits: string;
};

const CATEGORY_LABELS: Record<string, string> = {
  restaurant: "Restaurant",
};

/** "restaurant" → "Restaurant". Unknown categories get a tidied-up version of the raw value. */
export function categoryLabel(category: string): string {
  return (
    CATEGORY_LABELS[category] ??
    category.replace(/_/g, " ").replace(/^\w/, (first) => first.toUpperCase())
  );
}
