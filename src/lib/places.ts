/** What the map knows about each place. Sent by /api/places as GeoJSON. */
export type PlaceProperties = {
  id: number;
  name: string;
  category: string;
  /** Left out when OpenStreetMap has no street address. */
  address?: string;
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
