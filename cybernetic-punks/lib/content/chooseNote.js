// lib/content/chooseNote.js
// Decides which meta_tiers.note a NEXUS tier regrade stores (app/api/cron/route.js). Pure + node-testable.
//
// WHY THIS EXISTS (2026-12-17): every regrade rewrites every row, and the model writes its note about the
// newest patch only. On 2026-12-15 a small patch replaced notes that described real changes with lines that
// said nothing had changed. A note that only says "no change", or that only names a four-part version, carries
// less than the note already stored, so the stored note stays.
//
// previous = the stored note, proposed = the model's note. Always returns a string.
const NO_CHANGE = /^no\s+(kit\s+)?change/i;
const FOUR_PART_VERSION = /\d+\.\d+\.\d+\.\d+/;

export function chooseNote(previous, proposed) {
  const stored = typeof previous === 'string' ? previous : '';
  const next = typeof proposed === 'string' ? proposed : '';
  const text = next.trim();
  if (!text) return stored;
  if (!stored.trim()) return next; // a new item still gets a note, whatever it says
  if (NO_CHANGE.test(text) || FOUR_PART_VERSION.test(text)) return stored;
  return text;
}
