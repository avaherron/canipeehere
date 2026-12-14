import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { buttonClass, NarrowPage } from "@/components/narrow-page";
import { deleteAccount, signOut } from "@/app/sign-in/actions";
import { SESSION_DAYS } from "@/lib/auth/config";
import { getCurrentUser } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage() {
  return (
    <NarrowPage>
      <h1 className="text-3xl font-semibold tracking-tight">Your account</h1>
      <Suspense fallback={<div className="h-48" aria-busy="true" />}>
        <AccountDetails />
      </Suspense>
    </NarrowPage>
  );
}

async function AccountDetails() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/account");

  return (
    <>
      <p className="mt-2 text-ink/75">
        Signed in as <span className="font-medium text-ink">{user.email}</span>. Only you can see this.
      </p>
      <p className="mt-2 text-sm text-ink/75">
        You stay signed in on this device for {SESSION_DAYS} days after your last visit.
      </p>

      <form action={signOut} className="mt-6">
        <button type="submit" className={buttonClass}>
          Sign out
        </button>
      </form>

      <p className="mt-6 text-sm">
        Missing a place, or spotted something wrong?{" "}
        <Link href="/feedback" className="font-medium text-accent underline underline-offset-2">
          Send feedback
        </Link>
      </p>

      <details className="mt-10 rounded-2xl bg-white p-4 ring-1 ring-ink/10">
        <summary className="cursor-pointer font-semibold">Delete my account</summary>
        <p className="mt-3 text-sm">
          This deletes your email address, every restroom fact you’ve reported and any feedback you’ve sent. It can’t
          be undone.
        </p>
        <form action={deleteAccount} className="mt-4">
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center rounded-xl bg-ink px-4 py-3 font-semibold text-white"
          >
            Delete my account and answers
          </button>
        </form>
      </details>
    </>
  );
}
