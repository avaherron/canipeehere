import type { Metadata } from "next";
import Link from "next/link";
import { NarrowPage } from "@/components/narrow-page";

export const metadata: Metadata = { title: "Feedback sent", robots: { index: false } };

export default function FeedbackSentPage() {
  return (
    <NarrowPage>
      <h1 className="text-3xl font-semibold tracking-tight">Thanks for your message</h1>
      <p className="mt-2 text-ink/75">We read every message, though we can’t reply to them.</p>
      <p className="mt-6">
        <Link href="/feedback" className="font-medium text-accent underline underline-offset-2">
          Send another
        </Link>
      </p>
    </NarrowPage>
  );
}
