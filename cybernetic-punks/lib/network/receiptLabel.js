// lib/network/receiptLabel.js
// The two short lines the homepage receipt (components/network/ReceiptPanel.js) shows for its source and
// its check. Pure + node-testable.
//
// WHY THIS EXISTS (Brief 568, 2026-12-17): the receipt used to print the row's raw verified_source text,
// which is an internal provenance note (it can name who supplied a copy, list other fields, or say
// "operator"), and it showed "Verified in-game, by hand" whenever that text contained "in-game". The text
// is not a public sentence, and no weapon_stats column says a value was checked by hand in game. So the
// panel now shows only a label from the fixed list below, chosen by code, and never the raw text.
//
// Add a class only with a test, and only for wording the data can back.
export const RECEIPT_SOURCE_CLASSES = {
  // Text that starts "Bungie Update <version> patch notes", e.g. "Bungie Update 1.3.0 patch notes (bungie.net, ...)".
  official_patch_notes: { source: 'Bungie patch notes', check: 'Traced to the official source' },
};

// Any other text (or none): a neutral pair that claims nothing about how the value was checked.
export const RECEIPT_FALLBACK = { source: 'Primary source on record', check: 'Checked against a primary source' };

const OFFICIAL_PATCH_NOTES = /^bungie update \d+(?:\.\d+)+ patch notes\b/i;

export function receiptSourceClass(verifiedSource) {
  const text = typeof verifiedSource === 'string' ? verifiedSource.trim() : '';
  if (OFFICIAL_PATCH_NOTES.test(text)) return 'official_patch_notes';
  return null;
}

// Returns { sourceClass, source, check }. Never returns any part of the input text.
export function receiptLabels(verifiedSource) {
  const sourceClass = receiptSourceClass(verifiedSource);
  const labels = (sourceClass && RECEIPT_SOURCE_CLASSES[sourceClass]) || RECEIPT_FALLBACK;
  return { sourceClass: sourceClass, source: labels.source, check: labels.check };
}

// The receipt object the panel renders, from one weapon_stats row and its page slug (app/page.js getReceipt).
export function buildReceipt(row, slug) {
  const labels = receiptLabels(row.verified_source);
  return {
    claim: row.name + ' deals ' + row.damage + ' damage per shot' + (row.damage_type ? ' (' + row.damage_type + ' damage)' : ''),
    source: labels.source,
    check: labels.check,
    href: '/marathon/weapons/' + slug,
    linkLabel: 'Inspect ' + row.name + ' on the weapon page',
  };
}
