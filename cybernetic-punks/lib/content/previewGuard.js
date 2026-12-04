// lib/content/previewGuard.js
// A PREVIEW must not rewrite tier notes (Brief 517). On 2026-12-03 the official post "Marathon Symbiosis
// Update Preview" counted as a patch, so NEXUS regraded and the live tier notes described changes that were
// five days away. Game-agnostic: the cron applies this to whichever game it is producing.
//
// CONTENT-BASED, no time window: what matters is what the newest patch-style official post IS. Real patch
// notes are allowed the moment they are posted, however recent the preview before them.
//
// When a clear patch title ("Patch Notes", "Hotfix", a version number) meets a body that mentions future
// dates, the title wins. Real notes often mention later events, and blocking them would lose the regrade:
// the patch counts as covered after one run, so there is no second chance the next day.

const TITLE_PREVIEW = /\b(preview|sneak peek|first look)\b/i;
const TITLE_RELEASED = /\bpatch notes\b|\bhot ?fix\b/i;
const VERSION = /\b(?:v|update|patch|version)\s*\d+(?:\.\d+)+/i;
const LIVE = /\b(?:now live|live now|out now|now available|is live|are live)\b/i;
const COMING = /\bcoming (?:soon|later|in|on)\b|\b(?:arrives?|arriving|launches|launching|releases|releasing) (?:on|in)\b/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DATED = /\b(?:arriv|launch|releas|com(?:es|ing)|goes? live|available)[^.\n]{0,60}?\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})\b/i;
const OPENING_CHARS = 1200;

function postedMs(item) {
  return Date.parse((item && (item.publishedAt || item.date)) || '');
}

// Does the text announce a launch date that is still ahead? The year comes from the post's own date.
function announcesFutureDate(text, item, now) {
  const m = DATED.exec(text);
  const posted = postedMs(item);
  if (!m || Number.isNaN(posted)) return false;
  const month = MONTHS.indexOf(m[1].toLowerCase());
  const postedOn = new Date(posted);
  const year = postedOn.getUTCFullYear() + (month < postedOn.getUTCMonth() - 6 ? 1 : 0);
  return Date.UTC(year, month, Number(m[2])) > now;
}

// Is this official post about something that is not live yet?
export function isPreviewPost(item, now) {
  const title = (item && item.title) || '';
  if (TITLE_PREVIEW.test(title)) return true;
  if (TITLE_RELEASED.test(title) || LIVE.test(title)) return false;
  if (COMING.test(title)) return true;
  if (VERSION.test(title)) return false;
  const opening = ((item && item.contents) || '').slice(0, OPENING_CHARS);
  if (LIVE.test(opening)) return false;
  return /\bpreview\b/i.test(opening) || COMING.test(opening) || announcesFutureDate(opening, item, now);
}

// Sorts a run's official posts for the regrade decision.
//   news       every gathered post (rawData.bungieNews)
//   patchItems the fresh ones that count as patches (is_patch_note)
//   rules      the game's sources.patchNotes.detection
// Returns:
//   released         patchItems that are real patches
//   previews         patch-style official posts that are previews, of any age still in the feed
//   newestIsPreview  the newest patch-style official post is a preview
export function splitPreviews(news, patchItems, rules, now) {
  const at = now === undefined ? Date.now() : now;
  const keywords = (rules && rules.keywords) || [];
  const patchStyle = (news || []).filter((n) => {
    const title = (n && n.title) || '';
    return n && n.is_official !== false && (n.is_patch_note
      || !!(rules && rules.versionRe && rules.versionRe.test(title))
      || keywords.some((k) => title.toLowerCase().includes(k)));
  });
  const newest = patchStyle.reduce((a, b) => (!a || postedMs(b) > postedMs(a) ? b : a), null);
  return {
    released: (patchItems || []).filter((n) => !isPreviewPost(n, at)),
    previews: patchStyle.filter((n) => isPreviewPost(n, at)),
    newestIsPreview: !!newest && isPreviewPost(newest, at),
  };
}

// Removes the text of preview posts from a prompt, so a regrade for a real patch cannot use it.
export function withoutPreviewText(prompt, previews) {
  return (previews || []).reduce((text, p) => {
    if (!p.contents) return text;
    return text.split(p.contents).join('(Text removed: this post previews changes that are not live. Do not use it for tier notes.)');
  }, prompt);
}
