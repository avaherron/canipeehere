import type { Match } from "@/lib/needs";

/**
 * How well a place fits the chosen filters: teal "✓ Meets all 3", amber for a close
 * match ("2 of 3: missing changing table"), plain for no match.
 */
export function MatchLabel({ match }: { match: Match }) {
  const tone =
    match.level === "all" ? "text-accent" : match.level === "some" ? "text-near-miss" : "text-ink/75";
  return (
    <span className={`block text-sm font-semibold ${tone}`}>
      {match.level === "all" && <span aria-hidden="true">✓ </span>}
      {match.text}
    </span>
  );
}

/** A checkbox drawn as a pill, matching the answer pills in the report form. */
export function NeedPill({
  value,
  label,
  checked,
  onChange,
}: {
  value: string;
  label: string;
  checked: boolean;
  /** With onChange the pill is controlled (map); without, it's a plain form field (list). */
  onChange?: (checked: boolean) => void;
}) {
  return (
    <label className="relative">
      <input
        type="checkbox"
        name="need"
        value={value}
        {...(onChange
          ? { checked, onChange: (event) => onChange(event.target.checked) }
          : { defaultChecked: checked })}
        className="peer sr-only"
      />
      <span className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-ink/20 bg-white px-4 text-sm peer-checked:border-accent peer-checked:bg-accent peer-checked:font-semibold peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
        {label}
      </span>
    </label>
  );
}
