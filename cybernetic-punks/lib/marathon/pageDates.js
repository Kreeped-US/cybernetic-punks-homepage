// lib/marathon/pageDates.js
// Two dates for the static, sourced Marathon pages /marathon/nightfall and /marathon/pve (Brief 137),
// the same split as lib/vaultBreaker.js and the DMZ bounties/bosses pages:
//   *_LAST_UPDATED     = when the page was last CHECKED AGAINST ITS SOURCES. Feeds the visible
//                        "Checked against source on" / "last checked against the source" line.
//                        Moves only on a real source pass, never on a wording change.
//   *_CONTENT_CHANGED  = when the page's own content last changed. Feeds WebPage.dateModified (where the
//                        page has one) and the sitemap lastmod (lib/sitemap/eligible.js imports it).
//                        Never earlier than *_LAST_UPDATED.
// In a lib module, not the page, because a Next page file may not export extra names and the sitemap
// must read the same constant the page renders. Date strings ('YYYY-MM-DD'), as next/sitemap emits
// them verbatim.
//
// NIGHTFALL. Whole-page source check 2026-09-17 (the X calendar image and the Sep 14 dev update).
// Content changed 2026-10-16 (328f8af2, Ranked note and hero lede wording, Brief 77). Partial checks
// after the whole-page check, which do NOT move LAST_UPDATED: 2026-10-07 (ce2977ea) four rows against
// the Oct 6 roadmap; 2026-10-16 (328f8af2) the Ranked wording against the Sep 16 X post.
// Content changed 2026-12-07 (Brief 522): the switch to "Symbiosis is now live" moved from 17:00Z to
// 18:00Z on Dec 8 (10AM PT, developer-stated). No source check, so LAST_UPDATED stays.
// Content changed 2026-12-08 (Brief 521): the /marathon/pve link label, "Marathon PvE (Dec 8)" to
// "Marathon PvE (live)". No source check, so LAST_UPDATED stays.
export const NIGHTFALL_LAST_UPDATED = '2026-09-17';
export const NIGHTFALL_CONTENT_CHANGED = '2026-12-08';

// PVE. Content change 2026-12-09 (Brief 539): a link to the new /marathon/modes/deathmatch page in the
// "What we'll add next" link row. No source check, so LAST_UPDATED stays 2026-12-03.
// Content change 2026-12-08 (Brief 521, launch-day flip: pills, status line, tense, metadata, FAQ
// tense; no source check, so LAST_UPDATED stays 2026-12-03).
// Source check and content change 2026-12-03 (Brief 490: the Expedition cards checked against the
// developer's December 1 and 2 text as summarized on our Symbiosis page; Challenge Run rename, faction
// loadouts, Run Score, Beginner difficulty, the Launch week block, updated unknowns). The bungie.net source
// pages were not reopened on 2026-12-03. Earlier: source check and content change 2026-11-12 (Brief 376);
// source check 2026-09-14, content change 2026-10-15 (3e1e3200).
export const PVE_LAST_UPDATED = '2026-12-03';
export const PVE_CONTENT_CHANGED = '2026-12-09';
