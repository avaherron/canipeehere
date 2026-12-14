import type { Metadata } from "next";
import { NarrowPage } from "@/components/narrow-page";

export const metadata: Metadata = { title: "Account deleted", robots: { index: false } };

export default function AccountDeletedPage() {
  return (
    <NarrowPage>
      <h1 className="text-3xl font-semibold tracking-tight">Your account is deleted</h1>
      <p className="mt-2 text-ink/75">
        Your email address, every restroom fact you reported and any feedback you sent have been removed, and you’re
        signed out.
      </p>
    </NarrowPage>
  );
}
