// lib/marathon/updateNotices.js
// Brief 548 (2026-12-09): dated "Update 1.3.0" notices on 13 high-citation Marathon pages that the Brief 547 audit
// found stale. ADDED notices only: no article body, page text or data table is changed. Rendered by
// components/marathon/UpdateNotice.js in the server HTML, above each page's main content.
//
// Source of truth for every item: Bungie's Marathon Update 1.3.0 patch notes, the operator-pasted copy
// (Desktop marathon-update-1-3-0-notes.txt, 446 lines, sha256
// 7f269be1046b83b874075f81baa9160b17cdafdd38e9855ddcff5cd7c6b34cc2). The findings come from the Brief 547 audit
// report (sha256 7cf2ff61684db9d542c192de417bd177941e9be6460290d1a99d3fba99332ba1): only CONTRADICTED and
// OUTDATED findings of severity HIGH, plus the MEDIUM ones for the Misriah 2442 article and /marathon/pve.
//
// Shape: { key, patch, since, active, items: [ { text, noteLines, noteQuote } ] }
//   key       - a page path ('/marathon/...') or a feed_items id (Intel articles)
//   text      - the rendered sentence, our own words, stating only what the notes state
//   noteLines - 1-based line numbers in the 446-line notes file
//   noteQuote - the exact notes words the text rests on, NOT rendered; several line fragments are joined by ' | '
//               and each fragment is a substring of one of noteLines. Every number in text (other than the
//               patch name 1.3.0) appears in noteQuote; a test enforces both.
// Remove a notice by setting active: false (it then renders nothing).
//
// Brief 554 (2026-12-11): the operator ran the 130c weapon_stats SQL (Brief 553 checked the rows), so the Stryder M1T,
// Magnum MC and Demolition HMG items now say our weapon page lists the 1.3.0 value instead of "our table has not been
// updated". Every other item is unchanged.

export const UPDATE_NOTES_URL = 'https://www.bungie.net/News/Article/marathon_update_1_3_0';

const ITEM = {
  signalJammer: { text: 'The 1.3.0 notes say the Signal Jammer duration was reduced from 2 minutes to 18 seconds.', noteLines: [387, 388], noteQuote: 'Signal Jammer | Reduced duration from 2 minutes to 18 seconds.' },
  v22Speed: { text: 'The 1.3.0 notes say the V22 Volt Thrower projectile speed was reduced from 80m/s to 78m/s.', noteLines: [230, 234], noteQuote: 'V22 Volt Thrower | Reduced projectile speed from 80m/s to 78m/s.' },
  misriahPve: { text: 'Bungie\'s 1.3.0 notes list a 75% damage increase for the Misriah 2442 against PvE enemies only, in both Expedition and Extraction.', noteLines: [299, 300], noteQuote: 'Misriah 2442 | Increased damage by 75% against PVE enemies only in both Expedition and Extraction.' },
  stryder: { text: 'The 1.3.0 notes say the Stryder M1T base damage was increased from 31 to 32; our Stryder M1T weapon page now lists damage 32.', noteLines: [246, 248], noteQuote: 'Stryder M1T | Increased base damage from 31 to 32.' },
  chipRarity: { text: 'The 1.3.0 notes say all chip families were condensed into a single rarity; the chip rarity tiers named on this page describe the earlier system.', noteLines: [320], noteQuote: 'All chip families have been condensed into a single rarity.' },
  chipLadder: { text: 'The 1.3.0 notes say all chip families were condensed into a single rarity; the rarity ladders on this page describe the earlier system.', noteLines: [320], noteQuote: 'All chip families have been condensed into a single rarity.' },
  newChips: { text: 'Bungie\'s 1.3.0 notes list 10 new chip mods added to the loot pool; this page does not list them yet.', noteLines: [321], noteQuote: 'Added 10 new Chip Mods to the loot pool:' },
  magnum: { text: 'Bungie\'s 1.3.0 notes list the Magnum MC rate of fire decreased from 140rpm to 110rpm and its damage increased from 39 to 43; our Magnum MC weapon page now lists damage 43 and rate of fire 110rpm.', noteLines: [304, 305, 306], noteQuote: 'Magnum MC | Decreased rate of fire from 140rpm to 110rpm. | Increased damage from 39 to 43.' },
  preyTracker: { text: 'The 1.3.0 notes say the Sentinel Prey Tracker base duration was increased from 15 seconds to 20 seconds.', noteLines: [124, 125, 126], noteQuote: 'Sentinel | Prey Tracker | Increased base duration from 15 seconds to 20 seconds.' },
  brrt: { text: 'The 1.3.0 notes say the BRRT SMG base damage was increased from 11 to 11.5.', noteLines: [219, 221], noteQuote: 'BRRT SMG | Increased base damage from 11 to 11.5.' },
  sponsoredKits: { text: 'The 1.3.0 notes say new faction loadouts function as replacements for the old Sponsored Kits.', noteLines: [54], noteQuote: 'New faction loadouts are available. These function as replacements for the old Sponsored Kits.' },
  cradleReset: { text: 'The 1.3.0 notes say evolving your Cradle resets it to level 1.', noteLines: [43, 44], noteQuote: 'Evolving your Cradle will: | Reset it to level 1.' },
  demolition: { text: 'The 1.3.0 notes say the Demolition HMG base damage was decreased from 30.5 to 27; our Demolition HMG weapon page now lists damage 27.', noteLines: [257, 259], noteQuote: 'Demolition HMG | Decreased base damage from 30.5 to 27.' },
  pveDamage: { text: 'Bungie\'s 1.3.0 notes add a rarity damage increase system in Expedition mode only, where higher rarity weapons do more damage against PvE combatants.', noteLines: [184], noteQuote: 'Added a rarity damage increase system in Expedition mode only. This means that the higher rarity your weapon is, the more damage it does against PVE combatants.' },
  pveMisriah: { text: 'Bungie\'s 1.3.0 notes also list weapon damage increases against PvE enemies, for example 75% for the Misriah 2442 against PvE enemies only.', noteLines: [299, 300], noteQuote: 'Misriah 2442 | Increased damage by 75% against PVE enemies only in both Expedition and Extraction.' },
  pveCashOut: { text: 'The 1.3.0 notes say that once you complete a run series, you can cash out your rewards or ante up into a new series with a higher difficulty.', noteLines: [8], noteQuote: 'Once you complete a run series, you can cash out your rewards or ante up into a new series with a higher difficulty.' },
};

function notice(key, label, items) {
  return { key: key, label: label, patch: '1.3.0', since: '2026-12-09', active: true, items: items };
}

export const UPDATE_NOTICES = [
  // Intel articles (feed_items ids; the label is for people reading this file).
  notice('83aadc6a-2f21-4e28-b7d3-9d742ac34872', 'Signal Jammer purchase guide', [ITEM.signalJammer]),
  notice('3cb11ddd-5f8a-4d1c-8c9b-0e8b3e3f5842', 'Assassin meta', [ITEM.v22Speed]),
  notice('efc00fd2-2f5e-4e4b-b5e8-60626ec4a219', 'Misriah 2442 Season 2 build', [ITEM.misriahPve]),
  notice('5a621cf2-0e5c-4ae1-b412-a8dff3ba27b1', 'Season 2 weapon mod priority', [ITEM.stryder]),
  notice('ea3d4c7f-3c63-48b4-a6e6-7fd2579cd785', 'Season 2 weapon mods essential', [ITEM.chipRarity]),
  notice('a3a40f68-5eea-45d9-ba3a-93e5f95f5b42', 'Sentinel high-rank build', [ITEM.magnum, ITEM.preyTracker, ITEM.brrt]),
  notice('7e9d45c7-3645-4720-9fe2-f585abc0a530', 'Sentinel Castle Doctrine shotgun build', [ITEM.magnum]),
  notice('253c3e04-c33d-4a5a-9d0c-b534e47c5201', 'Cryo Archive endgame guide', [ITEM.sponsoredKits, ITEM.cradleReset]),
  notice('e9d294e7-38ba-49d1-993f-0ef4594f05f9', 'Cryo Archive raid guide', [ITEM.brrt]),
  // Pages.
  notice('/marathon/mods/chip', 'Chip mods', [ITEM.chipLadder, ITEM.newChips]),
  notice('/marathon/weapons/demolition-hmg', 'Demolition HMG', [ITEM.demolition]),
  notice('/marathon/uniques/fist-of-phobos', 'Fist of Phobos', [ITEM.stryder]),
  notice('/marathon/pve', 'Marathon PvE', [ITEM.pveDamage, ITEM.pveMisriah, ITEM.pveCashOut]),
];

// The active notice for a key, or null (so the caller renders nothing).
export function findUpdateNotice(key) {
  if (!key) return null;
  var n = UPDATE_NOTICES.find(function (x) { return x.key === key; });
  return n && n.active && n.items && n.items.length ? n : null;
}

var MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
// '2026-12-09' -> 'UPDATE NOTE, DECEMBER 9, 2026'
export function noticeLabel(since) {
  var p = since.split('-');
  return 'UPDATE NOTE, ' + MONTHS[Number(p[1]) - 1] + ' ' + Number(p[2]) + ', ' + p[0];
}

export const NOTICE_LEAD = 'This page was written before Marathon Update 1.3.0 (December 8). Bungie\'s patch notes changed some of the details below:';
export const NOTICE_FOOTER = 'The original text below has not been changed.';

// Brief 588 (2026-12-22): a separate dated notice on the Magnum MC and M77 Assault Rifle weapon pages for Bungie's
// Update 1.3.0.1 notes (December 15), which say an optics mod's zoom level was raising the Range stat on the KKV,
// Magnum and M77. The notes name no variants and give no numbers, so only the two weapon pages that show a Range label
// for those names carry it: the KKV-9SD page shows no Range label, and the M77 Omnipositor (a unique) is left out.
// Kept apart from UPDATE_NOTICES because the 1.3.0 lead, source link and footer do not fit it. No notes words are
// stored here. Rendered by components/marathon/RangeOpticNotice.js; it changes no data, badge or date.
export const RANGE_OPTIC_NOTICE = {
  patch: '1.3.0.1',
  since: '2026-12-22',
  active: true,
  keys: ['/marathon/weapons/magnum-mc', '/marathon/weapons/m77-assault-rifle'],
  text: 'Bungie\'s Update 1.3.0.1 notes (December 15) say that the zoom level of an optics mod was unintentionally raising the Range stat on the KKV, Magnum and M77, and that this was fixed. The notes give no numbers and do not name variants. We have not re-checked this page\'s Range value since that fix, so treat it as last checked before December 15.',
};

// The Range notice for a key, or null (so the caller renders nothing).
export function findRangeOpticNotice(key) {
  var n = RANGE_OPTIC_NOTICE;
  return key && n.active && n.keys.indexOf(key) !== -1 ? n : null;
}
