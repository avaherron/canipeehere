import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 pt-[max(3rem,env(safe-area-inset-top))]">
      <h1 className="text-2xl font-semibold tracking-tight">We couldn’t find that page</h1>
      <p className="mt-2 text-ink/75">The place may have been removed, or the link may be wrong.</p>
      <Link href="/" className="mt-6 inline-block font-medium text-accent">
        <span aria-hidden="true">←</span> Back to map
      </Link>
    </main>
  );
}
