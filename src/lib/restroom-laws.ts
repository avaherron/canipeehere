/**
 * The note on local restroom laws that each place page shows, linked to the
 * official source.
 *
 * These are PLACEHOLDERS until the owner supplies the real text and links.
 * Never write or change a legal summary without the owner: it must come from an
 * official source.
 */
export type LawNote = {
  region: string;
  summary: string;
  /** The official source to link to; null until the owner supplies one. */
  source: { label: string; url: string } | null;
  placeholder: boolean;
};

const ARKANSAS: LawNote = {
  region: "Arkansas",
  summary:
    "Placeholder: a short, plain-language summary of the restroom laws that apply here will go here.",
  source: null,
  placeholder: true,
};

/** Every place so far is in Arkansas. When other states are added, choose by location. */
export function lawNoteFor(): LawNote {
  return ARKANSAS;
}
