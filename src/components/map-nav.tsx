"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NeedPill } from "@/components/match-label";
import { NEEDS, needsQuery, parseNeeds, type Need } from "@/lib/needs";

const linkClass = "py-1 text-accent underline-offset-2 hover:underline";

/**
 * The links under the map's title, plus the filter panel. Chosen needs live only in
 * the address (?need=…): changing them here rewrites the address in place, and the
 * map recolours. The map's position (#zoom/lat/lng) is kept.
 */
export function MapNav() {
  const searchParams = useSearchParams();
  const needs = parseNeeds(searchParams.getAll("need"));
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const query = needsQuery(needs);

  const setNeeds = (next: readonly Need[]) => {
    const q = needsQuery(next);
    window.history.replaceState(null, "", `${window.location.pathname}${q ? `?${q}` : ""}${window.location.hash}`);
  };
  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <>
      <nav aria-label="Site" className="mt-1.5 flex flex-wrap gap-x-4 text-sm font-medium">
        <Link href={query ? `/places?${query}` : "/places"} className={linkClass}>
          List of places
        </Link>
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="map-filters"
          className={linkClass}
        >
          {needs.length > 0 ? `Filters (${needs.length})` : "Filter"}
        </button>
        {/* Not "Sign in": the home page stays static, so it can't know who's signed in.
            The account page sends signed-out visitors to sign in. */}
        <Link href="/account" className={linkClass}>
          Account
        </Link>
        <Link href="/about" className={linkClass}>
          About
        </Link>
      </nav>
      {needs.length > 0 && <Legend />}
      {open && <FilterSheet needs={needs} query={query} onChange={setNeeds} onClose={close} />}
    </>
  );
}

/** What the dot colours mean while filters are on. */
function Legend() {
  const dot = "inline-block size-3 rounded-full align-[-1px]";
  return (
    <p className="mt-1 flex flex-wrap gap-x-3 text-xs">
      <span>
        <span aria-hidden="true" className={`${dot} bg-accent`} /> Meets all
      </span>
      <span>
        <span aria-hidden="true" className={`${dot} bg-near-miss`} /> Some
      </span>
      <span>
        <span aria-hidden="true" className={`${dot} border-2 border-[#5f6a71] bg-ground`} /> None or not reported
      </span>
    </p>
  );
}

function FilterSheet({
  needs,
  query,
  onChange,
  onClose,
}: {
  needs: Need[];
  query: string;
  onChange: (next: readonly Need[]) => void;
  onClose: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const toggle = (need: Need, on: boolean) =>
    onChange(NEEDS.filter((n) => (n === need ? on : needs.includes(n))));

  return (
    <div
      id="map-filters"
      role="dialog"
      aria-labelledby="map-filters-heading"
      className="pointer-events-auto fixed inset-x-0 bottom-0 z-20 max-h-[80dvh] overflow-y-auto rounded-t-3xl bg-ground px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl ring-1 ring-ink/10 sm:inset-x-auto sm:right-3 sm:bottom-3 sm:w-[26rem] sm:rounded-3xl"
    >
      <h2 id="map-filters-heading" ref={headingRef} tabIndex={-1} className="text-lg font-semibold outline-none">
        Filter by what you need
      </h2>
      <p className="mt-1 text-sm text-ink/75">Dots change colour to show which places match.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {NEEDS.map((need) => (
          <NeedPill
            key={need.slug}
            value={need.slug}
            label={need.label}
            checked={needs.includes(need)}
            onChange={(on) => toggle(need, on)}
          />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-accent px-4 font-semibold text-white"
        >
          Done
        </button>
        {needs.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="min-h-11 px-2 text-sm font-medium text-accent">
            Clear
          </button>
        )}
        <Link
          href={query ? `/places?${query}` : "/places"}
          className="min-h-11 content-center px-2 text-sm font-medium text-accent underline underline-offset-2"
        >
          See as a list
        </Link>
      </div>
    </div>
  );
}

/** What shows before the page's JavaScript runs: the same links, filter unavailable. */
export function MapNavFallback() {
  return (
    <nav aria-label="Site" className="mt-1.5 flex flex-wrap gap-x-4 text-sm font-medium">
      <Link href="/places" className={linkClass}>
        List of places
      </Link>
      <span className="py-1 text-ink/75">Filter</span>
      <Link href="/account" className={linkClass}>
        Account
      </Link>
      <Link href="/about" className={linkClass}>
        About
      </Link>
    </nav>
  );
}
