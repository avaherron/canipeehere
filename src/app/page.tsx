import { PlaceMap } from "@/components/place-map";

export default function HomePage() {
  return (
    <main className="relative h-dvh w-full overflow-hidden">
      <PlaceMap />

      {/* Floats over the map; pointer-events-none lets map gestures pass through the gaps. */}
      <header className="pointer-events-none absolute inset-x-0 top-0 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto inline-block rounded-2xl bg-ground/95 px-4 py-2.5 shadow-md ring-1 ring-ink/10">
          <h1 className="text-xl leading-tight font-semibold tracking-tight">Can I Pee Here?</h1>
          <p className="text-sm text-ink/75">Restroom facts for Northwest Arkansas</p>
        </div>
      </header>
    </main>
  );
}
