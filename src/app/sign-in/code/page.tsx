import { and, eq, gt, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NarrowPage, Notice } from "@/components/narrow-page";
import { getDb } from "@/db";
import { loginCodes } from "@/db/schema";
import { CODE_MINUTES } from "@/lib/auth/config";
import { hashToken, maskEmail } from "@/lib/auth/crypto";
import { signInAvailability } from "@/lib/auth/server";
import { CodeForm } from "./code-form";

export const metadata: Metadata = {
  title: "Enter your code",
  robots: { index: false },
  // The address holds the sign-in link's secret; don't pass it to other sites.
  referrer: "no-referrer",
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * Step 2 of signing in. Reached two ways:
 * 1. Right after asking for a code (?r=…): type the code from the email.
 * 2. From the link in the email (?r=…&c=…): the code is filled in; one tap finishes.
 *    The tap matters: email scanners open links automatically, and must not sign anyone in.
 */
export default function CodePage({ searchParams }: PageProps<"/sign-in/code">) {
  return (
    <NarrowPage>
      <Suspense fallback={<div className="h-48" aria-busy="true" />}>
        {searchParams.then(({ r, c }) => (
          <CodeStep token={first(r) ?? ""} code={first(c)} />
        ))}
      </Suspense>
    </NarrowPage>
  );
}

async function CodeStep({ token, code }: { token: string; code?: string }) {
  const availability = signInAvailability();
  if (!availability.ok) return <Notice>Sign-in isn’t available here.</Notice>;

  const [pending] = token
    ? await getDb()
        .select({ email: loginCodes.email, nextPath: loginCodes.nextPath })
        .from(loginCodes)
        .where(and(eq(loginCodes.tokenHash, hashToken(token)), gt(loginCodes.expiresAt, sql`now()`)))
    : [];

  if (!pending) {
    return (
      <>
        <h1 className="text-3xl font-semibold tracking-tight">This code has expired</h1>
        <p className="mt-2 text-ink/75">
          Codes work once, for {CODE_MINUTES} minutes. If you asked for another code since, only the newest one works.
        </p>
        <Link href="/sign-in" className="mt-6 inline-block font-medium text-accent">
          Get a new code <span aria-hidden="true">→</span>
        </Link>
      </>
    );
  }

  const fromLink = Boolean(code);
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{fromLink ? "Finish signing in" : "Check your email"}</h1>
      <p className="mt-2 text-ink/75">
        {fromLink
          ? `Signing in as ${maskEmail(pending.email)}.`
          : `We sent a 6-digit code to ${maskEmail(pending.email)}. It works for ${CODE_MINUTES} minutes.`}
      </p>
      <div className="mt-6">
        <CodeForm token={token} code={code} />
      </div>
      <p className="mt-6 text-sm text-ink/75">
        Didn’t get it? Check your spam folder, or{" "}
        <Link
          href={`/sign-in?next=${encodeURIComponent(pending.nextPath)}`}
          className="font-medium text-accent underline underline-offset-2"
        >
          send a new code
        </Link>
        .
      </p>
    </>
  );
}
