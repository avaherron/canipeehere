"use client";

import { startTransition, useActionState, useState } from "react";
import { buttonClass, Notice } from "@/components/narrow-page";
import { FACT_SECTIONS, type Fact, type FactKey } from "@/lib/facts";
import type { SaveState } from "./actions";

type Fields = Record<FactKey, string>;
type Action = (previous: SaveState, formData: FormData) => Promise<SaveState>;

/**
 * Every question from facts.ts, with "Not sure" as the default. Follow-up questions
 * appear only when their lead answer calls for them. Nothing chosen is lost if the
 * server sends back an error.
 */
export function ReportForm({ initial, action }: { initial: Fields; action: Action }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [fields, setFields] = useState(initial);
  const set = (key: FactKey, value: string) => setFields((current) => ({ ...current, [key]: value }));

  const shown = (fact: Fact) =>
    !fact.showIf || fields[fact.showIf.fact] === (fact.showIf.equals === true ? "yes" : String(fact.showIf.equals));
  const answered = FACT_SECTIONS.flatMap((section) => section.facts).filter(
    (fact) => shown(fact) && fields[fact.key] !== "",
  ).length;

  return (
    <form
      // Submitting by hand (not `action={…}`) stops React from resetting the form
      // after the server answers, which would wipe the answers if it sent an error.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      {FACT_SECTIONS.map((section) => (
        <section key={section.title} className="mt-8">
          <h2 className="text-lg font-semibold">{section.title}</h2>
          <div className="mt-2 divide-y divide-ink/10 rounded-2xl bg-white ring-1 ring-ink/10">
            {section.facts.filter(shown).map((fact) => (
              <Question key={fact.key} fact={fact} value={fields[fact.key]} onChange={(v) => set(fact.key, v)} />
            ))}
          </div>
        </section>
      ))}

      <div className="sticky bottom-0 -mx-4 mt-8 border-t border-ink/10 bg-ground/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        {state?.errors && (
          <div className="mb-3 space-y-2">
            {state.errors.map((error) => (
              <Notice key={error} tone="error">
                {error}
              </Notice>
            ))}
          </div>
        )}
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : answered === 0 ? "Save my answers" : `Save my answers (${answered})`}
        </button>
      </div>
    </form>
  );
}

function Question({ fact, value, onChange }: { fact: Fact; value: string; onChange: (value: string) => void }) {
  if (fact.kind === "count") {
    const id = `field-${fact.key}`;
    return (
      <div className="px-4 py-4">
        <label htmlFor={id} className="block text-sm font-medium">
          {fact.question}
        </label>
        <div className="mt-2 flex items-center gap-3">
          <input
            id={id}
            name={fact.key}
            type="number"
            inputMode="numeric"
            min={fact.min}
            max={fact.max}
            step={1}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="w-24 rounded-xl border border-ink/20 bg-white px-3 py-2.5 text-base focus:border-accent"
          />
          <span className="text-sm text-ink/75">Leave blank if you’re not sure.</span>
        </div>
      </div>
    );
  }

  const choices =
    fact.kind === "yesNo"
      ? [
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
        ]
      : fact.options;

  return (
    <fieldset className="px-4 py-4">
      <legend className="float-left w-full text-sm font-medium">{fact.question}</legend>
      <div className="clear-both flex flex-wrap gap-2 pt-2">
        {[...choices, { value: "", label: "Not sure" }].map((choice) => (
          <label key={choice.value} className="relative">
            <input
              type="radio"
              name={fact.key}
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
              className="peer sr-only"
            />
            <span className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-ink/20 bg-white px-4 text-sm peer-checked:border-accent peer-checked:bg-accent peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
              {choice.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
