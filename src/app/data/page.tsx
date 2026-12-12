import type { Metadata } from "next";
import { NarrowPage } from "@/components/narrow-page";
import { LICENSE_NOTE } from "@/lib/open-data";

export const metadata: Metadata = {
  title: "Download the data",
  description: "Every place on Can I Pee Here? with its combined restroom facts, free to reuse under the ODbL.",
};

const linkClass = "font-medium text-accent underline underline-offset-2";

/**
 * The open data page. The places come from OpenStreetMap under the ODbL, which asks
 * that databases built from it stay open, so everything shown on the site can be
 * downloaded here. Never includes emails or who answered what.
 */
export default function DataPage() {
  return (
    <NarrowPage>
      <h1 className="text-3xl font-semibold tracking-tight">Download the data</h1>
      <p className="mt-3">
        Every place on the map, with its combined restroom facts, is free to download and reuse. It’s the same
        information the place pages show, updated about once an hour.
      </p>

      <ul className="mt-6 divide-y divide-ink/10 rounded-2xl bg-white ring-1 ring-ink/10">
        <li>
          <a href="/data/places.csv" className="block px-4 py-3 hover:bg-ink/5">
            <span className="block font-semibold text-accent">places.csv</span>
            <span className="block text-sm text-ink/75">For spreadsheets. One row per place, one column per question.</span>
          </a>
        </li>
        <li>
          <a href="/data/places.geojson" className="block px-4 py-3 hover:bg-ink/5">
            <span className="block font-semibold text-accent">places.geojson</span>
            <span className="block text-sm text-ink/75">For mapping tools. The same data, with locations.</span>
          </a>
        </li>
      </ul>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">What’s in it</h2>
        <ul className="list-disc space-y-2 pl-5 marker:text-ink/75">
          <li>Each place’s name, type, address, location and OpenStreetMap id.</li>
          <li>How many people have reported on it.</li>
          <li>
            For each question, the combined answer: “yes”, “no”, a choice (like “air_dryer”), a number, “reports
            differ”, or blank when nobody has said.
          </li>
          <li>
            Never included: email addresses, accounts, or who answered what.
          </li>
        </ul>
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-xl font-semibold">Licence</h2>
        <p>{LICENSE_NOTE}</p>
        <p>
          If you use it, please credit “© OpenStreetMap contributors” and Can I Pee Here?, and share what you build
          from it under the same licence. Place details can be improved at the source on{" "}
          <a href="https://www.openstreetmap.org/" className={linkClass}>
            OpenStreetMap
          </a>
          .
        </p>
      </section>
    </NarrowPage>
  );
}
