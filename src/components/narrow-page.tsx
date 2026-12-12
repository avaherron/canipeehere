import Link from "next/link";
import type { ReactNode } from "react";

/** A simple, phone-width page with a way back to the map. Used by sign-in and account pages. */
export function NarrowPage({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto max-w-md px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(3rem,env(safe-area-inset-bottom))]">
      <Link href="/" className="inline-flex items-center gap-1 py-2 text-sm font-medium text-accent">
        <span aria-hidden="true">←</span> Back to map
      </Link>
      <div className="mt-6">{children}</div>
    </main>
  );
}

/** A shared look for form buttons. */
export const buttonClass =
  "inline-flex w-full items-center justify-center rounded-xl bg-accent px-4 py-3 font-semibold text-white disabled:opacity-60";

/** A shared look for text inputs. */
export const inputClass =
  "mt-1 block w-full rounded-xl border border-ink/20 bg-white px-3 py-3 text-base text-ink placeholder:text-ink/70 focus:border-accent";

/** A message box for errors and notices. Errors are announced to screen readers. */
export function Notice({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "error" }) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={`rounded-xl px-3 py-2 text-sm ${tone === "error" ? "bg-near-miss/10 text-near-miss" : "bg-ink/5"}`}
    >
      {children}
    </p>
  );
}
