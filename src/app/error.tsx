"use client";

import Link from "next/link";

/**
 * Shown when a page fails to load (for example, the database is briefly
 * unreachable). Error pages must run in the browser, so this is a client component.
 */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 pt-[max(3rem,env(safe-area-inset-top))]">
      <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-2 text-ink/75">This page didn’t load. It’s usually brief, so please try again.</p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-11 items-center rounded-xl bg-accent px-4 font-semibold text-white"
        >
          Try again
        </button>
        <Link href="/" className="font-medium text-accent">
          <span aria-hidden="true">←</span> Back to map
        </Link>
      </div>
    </main>
  );
}
