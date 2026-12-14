"use client";

import { startTransition, useActionState, useState } from "react";
import { buttonClass, inputClass, Notice } from "@/components/narrow-page";
import { characterCount, FEEDBACK_MAX_LENGTH, FEEDBACK_TOPICS, type FeedbackTopic } from "@/lib/feedback";
import type { FeedbackState } from "./actions";

type Action = (previous: FeedbackState, formData: FormData) => Promise<FeedbackState>;

/** Pick a topic, write a message. Nothing typed is lost if the server sends back an error. */
export function FeedbackForm({
  action,
  place,
  initialTopic,
}: {
  action: Action;
  /** The place it's about, when they came from a place page. */
  place: { id: number; name: string } | null;
  initialTopic: FeedbackTopic | "";
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const [topic, setTopic] = useState(initialTopic);
  const [message, setMessage] = useState("");
  const length = characterCount(message);
  const tooLong = length > FEEDBACK_MAX_LENGTH;
  const hint = FEEDBACK_TOPICS.find((t) => t.value === topic)?.hint ?? "Your message";

  return (
    <form
      className="mt-6"
      // Submitting by hand (not `action={…}`) stops React from clearing the form when
      // the server sends back an error.
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      {place && (
        <>
          <input type="hidden" name="place" value={place.id} />
          <p className="mb-4 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-ink/10">
            About: <span className="font-semibold">{place.name}</span>
          </p>
        </>
      )}

      <fieldset>
        <legend className="text-sm font-medium">What’s it about?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {FEEDBACK_TOPICS.map((choice) => (
            <label key={choice.value} className="relative">
              <input
                type="radio"
                name="topic"
                value={choice.value}
                checked={topic === choice.value}
                onChange={() => setTopic(choice.value)}
                className="peer sr-only"
              />
              <span className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-ink/20 bg-white px-4 text-sm peer-checked:border-accent peer-checked:bg-accent peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
                {choice.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label htmlFor="feedback-message" className="mt-6 block text-sm font-medium">
        Message
      </label>
      <textarea
        id="feedback-message"
        name="message"
        rows={6}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        placeholder={hint}
        aria-describedby="feedback-count feedback-privacy"
        className={`${inputClass} resize-y`}
      />
      <p id="feedback-count" className={`mt-1 text-right text-sm ${tooLong ? "font-semibold text-near-miss" : "text-ink/75"}`}>
        {length} / {FEEDBACK_MAX_LENGTH}
        {tooLong && " (too long)"}
      </p>
      <p id="feedback-privacy" className="mt-2 text-sm text-ink/75">
        Only we see this; it’s never shown on the site. Please leave out personal details like your phone number. It’s
        deleted if you delete your account.
      </p>

      {state?.errors && (
        <div className="mt-4 space-y-2">
          {state.errors.map((error) => (
            <Notice key={error} tone="error">
              {error}
            </Notice>
          ))}
        </div>
      )}
      <button type="submit" disabled={pending} className={`${buttonClass} mt-6`}>
        {pending ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
