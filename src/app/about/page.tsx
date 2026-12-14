import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { NarrowPage } from "@/components/narrow-page";
import { CODE_MINUTES, FEEDBACK_PER_USER_PER_DAY, NEW_ACCOUNTS_PER_NETWORK_PER_DAY, SESSION_DAYS } from "@/lib/auth/config";

export const metadata: Metadata = {
  title: "About and privacy",
  description:
    "What Can I Pee Here? is, where its restroom facts come from, and exactly what it stores about you (very little).",
};

/**
 * About and privacy. Everything here must stay true to what the code does: when
 * sign-in, storage or limits change, update this page in the same pull request.
 * Copy is a draft for the owner to edit.
 */
export default function AboutPage() {
  return (
    <NarrowPage>
      <h1 className="text-3xl font-semibold tracking-tight">About Can I Pee Here?</h1>
      <p className="mt-3">
        Can I Pee Here? shows what the restrooms are like at restaurants, stores and public places, so you can plan
        before you go. It’s free, it needs no account to use, and it keeps to facts: every answer is a yes or no, a
        number, or a choice from a list.
      </p>

      <Section title="Where the facts come from">
        <p>
          From people who’ve been there. Anyone can look; adding facts takes a free account. Each person’s answers count
          once per place, and a new set of answers replaces their old one.
        </p>
        <p>
          When people’s answers differ, a place shows the most common answer, or the middle number. If answers are
          evenly split, it says “Reports differ” rather than picking one. A question nobody has answered says “Not
          reported yet”. A blank is never counted as a no.
        </p>
      </Section>

      <Section title="Where the places come from">
        <p>
          Place names, addresses and locations come from{" "}
          <a href="https://www.openstreetmap.org/" className="font-medium text-accent underline underline-offset-2">
            OpenStreetMap
          </a>
          , a map anyone can edit, © OpenStreetMap contributors, under the{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            className="font-medium text-accent underline underline-offset-2"
          >
            Open Database License
          </a>
          . If a name or address is wrong, each place page has a link to fix it there. The map itself is drawn by
          OpenFreeMap using OpenMapTiles.
        </p>
      </Section>

      <Section title="Privacy: what we store" id="privacy">
        <p className="font-semibold">If you’re just looking:</p>
        <List>
          <li>Nothing. No account, no cookies, no analytics, no tracking.</li>
          <li>
            Filters you choose live only in the page address, so you can bookmark them. We don’t keep them.
          </li>
          <li>
            <strong>Near me</strong> (on the map) and <strong>Nearest first</strong> (on the list) ask for your
            location only when you tap them. Your phone or browser works out where you are, and the map and list use it
            right there on your device. It’s never sent to us or stored, and it’s forgotten when you reload or close the
            page. Once you’ve used it, the map position in the page address is rounded off to within about half a mile,
            so a link you share doesn’t show exactly where you were.
          </li>
          <li>
            Map pictures load from OpenFreeMap, which sets no cookies. Our host, Vercel, briefly sees your IP address
            to deliver pages, as any website’s host does. We don’t store it.
          </li>
        </List>

        <p className="mt-4 font-semibold">If you sign in to add facts:</p>
        <List>
          <li>
            <strong>Your email address</strong>, only to send sign-in codes. It’s never shown to anyone, and nothing you
            report is shown next to it. We send codes through Resend, an email service, which sees your address.
          </li>
          <li>
            <strong>The answers you give</strong>, which are combined with other people’s.
          </li>
          <li>
            <strong>Any feedback you send</strong>, kept with your account. Only we read it; it’s never shown on the
            site. You can send {FEEDBACK_PER_USER_PER_DAY} messages a day.
          </li>
          <li>
            <strong>One cookie</strong> that keeps you signed in on that device. It lasts {SESSION_DAYS} days after your
            last visit, or until you sign out.
          </li>
          <li>
            Your account is only created when you use a code, so an address that never signs in isn’t kept. Codes work
            once, for {CODE_MINUTES} minutes.
          </li>
          <li>
            To stop people making lots of fake accounts, each network (like a home Wi-Fi) can make{" "}
            {NEW_ACCOUNTS_PER_NETWORK_PER_DAY} new accounts a day. We count this with a scrambled code made from the
            first part of your IP address. The scramble changes every day and the count is deleted when the day ends.
            We never store IP addresses.
          </li>
        </List>

        <p className="mt-4">
          You can delete your account any time from{" "}
          <Link href="/account" className="font-medium text-accent underline underline-offset-2">
            your account page
          </Link>
          . That removes your email address, every answer you gave and any feedback you sent.
        </p>
      </Section>

      <Section title="Suggestions and problems">
        <p>
          Missing a place, spotted something wrong, or want a question added?{" "}
          <Link href="/feedback" className="font-medium text-accent underline underline-offset-2">
            Send feedback
          </Link>{" "}
          (it needs a free account, to keep out spam).
        </p>
      </Section>

      <Section title="Restroom laws">
        <p>
          Each place page will have a short note on the restroom laws that apply there, linked to the official
          source. Those notes are still being written.
        </p>
      </Section>
    </NarrowPage>
  );
}

function Section({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-8 scroll-mt-4 space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function List({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5 marker:text-ink/75">{children}</ul>;
}
