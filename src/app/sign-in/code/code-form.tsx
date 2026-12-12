"use client";

import { useActionState } from "react";
import { buttonClass, inputClass, Notice } from "@/components/narrow-page";
import { verifyCode } from "../actions";

export function CodeForm({ token, code }: { token: string; code?: string }) {
  const [state, action, pending] = useActionState(verifyCode, null);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="r" value={token} />
      <label className="block">
        <span className="text-sm font-medium">6-digit code</span>
        <input
          name="code"
          required
          defaultValue={code}
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9 ]{6,7}"
          maxLength={7}
          placeholder="123456"
          className={`${inputClass} text-center font-semibold tracking-[0.4em]`}
        />
      </label>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Signing in…" : "Finish signing in"}
      </button>
    </form>
  );
}
