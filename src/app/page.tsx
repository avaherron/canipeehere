import Link from "next/link";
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
          <nav aria-label="Site" className="mt-1.5 flex flex-wrap gap-x-4 text-sm font-medium">
            <Link href="/places" className="py-1 text-accent underline-offset-2 hover:underline">
              List of places
            </Link>
            {/* Not "Sign in": the home page stays static, so it can't know who's signed in.
                The account page sends signed-out visitors to sign in. */}
            <Link href="/account" className="py-1 text-accent underline-offset-2 hover:underline">
              Account
            </Link>
          </nav>
        </div>
      </header>
    </main>
  );
}
