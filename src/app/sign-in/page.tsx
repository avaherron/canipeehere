import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NarrowPage, Notice } from "@/components/narrow-page";
import { safeNextPath } from "@/lib/auth/crypto";
import { getCurrentUser, signInAvailability } from "@/lib/auth/server";
import { EmailForm } from "./email-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <NarrowPage>
      <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-2 text-ink/75">
        Sign in to add restroom facts. We’ll email you a 6-digit code. No password needed.
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="h-36" aria-busy="true" />}>
          {searchParams.then(({ next }) => (
            <SignInForm next={safeNextPath(Array.isArray(next) ? next[0] : next)} />
          ))}
        </Suspense>
      </div>
      <p className="mt-6 text-sm text-ink/75">
        We use your email only to sign you in. It’s never shown to anyone, and nothing you report is shown next
        to it.{" "}
        <Link href="/about#privacy" className="font-medium text-accent underline underline-offset-2">
          What we store
        </Link>
      </p>
    </NarrowPage>
  );
}

async function SignInForm({ next }: { next: string }) {
  const availability = signInAvailability();
  if (!availability.ok) {
    return (
      <Notice>
        {availability.reason === "preview"
          ? "Sign-in works on the live site only, not on preview versions."
          : "Sign-in isn’t set up yet. Please try again later."}
      </Notice>
    );
  }

  if (await getCurrentUser()) redirect(next);
  return <EmailForm next={next} />;
}
