// lib/marathon/pveFaq.js
// The /marathon/pve FAQ -- the single source for the visible FAQ section (app/marathon/pve/page.js).
// Lives in lib/ because a Next.js page module may not export extra names. Every answer is Bungie-sourced:
// the Sep 14, 2026 "Nightfall Refresh and Symbiosis" dev update (and, for the Dec 8 date, the Oct 6 roadmap).
//
// DOCTRINE A1 (no FAQPage markup, on any page, any game; docs/doctrine-v3-amendments.md): DONE in Brief 491
// (2026-12-03). The FAQPage JSON-LD this page re-added on 2026-09-14 is removed, together with the
// pveFaqSchema helper that built it. The visible FAQ stays. Do not re-add FAQPage schema here.
// Brief 491 also reworded answer 2 in our own words (no quotation marks): the old text matched an earlier
// misquote of Bungie (flagged in Brief 72). Answers 1 and 3 are unchanged.
// Brief 521 (launch day): questions 1 and 2 and their answers moved to the past and present tense. Answer 3
// is unchanged. Nothing new is added: the mode name and date are already on the page.

export const PVE_FAQ_ITEMS = [
  {
    q: 'When did Marathon PvE launch?',
    a: "Marathon's first permanent PvE mode, Expedition, launched with the Symbiosis update on December 8, 2026. Bungie announced the date in its September 14, 2026 dev update.",
  },
  {
    q: 'Does Marathon have a PvE mode?',
    a: 'Yes. Expedition, Marathon\'s first permanent PvE experience, arrived with the Symbiosis update on December 8, 2026. Bungie describes it as a lasting mode rather than a limited-time event, and says it gives players a way to explore and progress outside the usual PvPvE extraction matches.',
  },
  {
    q: 'What is Marathon Symbiosis?',
    a: 'Symbiosis is Marathon\'s December 8, 2026 update. Bungie says it brings the first permanent PvE experience, a refreshed Perimeter zone, a new Runner shell, a social space with a firing range, an experimental Team Deathmatch mode, and onboarding improvements.',
  },
];
