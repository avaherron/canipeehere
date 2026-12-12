"use client";

import { startTransition, useActionState } from "react";
import { buttonClass, inputClass, Notice } from "@/components/narrow-page";
import { requestCode } from "./actions";

export function EmailForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(requestCode, null);

  return (
    <form
      className="space-y-4"
      // Submitted by hand so a refused request (say, a limit) doesn't clear the address.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="text-sm font-medium">Email</span>
        <input
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          className={inputClass}
        />
      </label>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Sending…" : "Email me a code"}
      </button>
    </form>
  );
}
