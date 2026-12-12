import { Suspense } from "react";
import { MapNav, MapNavFallback } from "@/components/map-nav";
import { PlaceMap } from "@/components/place-map";

/**
 * The home page: a full-screen map. The page itself is static; the parts that read
 * the chosen filters from the address (?need=…) render in the browser, inside
 * Suspense boundaries, as Next.js requires.
 */
export default function HomePage() {
  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <Suspense fallback={<div className="absolute inset-0 bg-ground" />}>
        <PlaceMap />
      </Suspense>

      {/* Floats over the map; pointer-events-none lets map gestures pass through the gaps. */}
      <header className="pointer-events-none absolute inset-x-0 top-0 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto inline-block rounded-2xl bg-ground/95 px-4 py-2.5 shadow-md ring-1 ring-ink/10">
          <h1 className="text-xl leading-tight font-semibold tracking-tight">Can I Pee Here?</h1>
          <p className="text-sm text-ink/75">Restroom facts for Northwest Arkansas</p>
          <Suspense fallback={<MapNavFallback />}>
            <MapNav />
          </Suspense>
        </div>
      </header>
    </main>
  );
}
