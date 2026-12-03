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

export const PVE_FAQ_ITEMS = [
  {
    q: 'When does Marathon PvE launch?',
    a: "Marathon's first permanent PvE experience launches with the Symbiosis update on December 8, 2026, per Bungie's September 14, 2026 dev update.",
  },
  {
    q: 'Is Marathon getting a PvE mode?',
    a: 'Yes. Bungie says Marathon is getting its first permanent PvE experience, a lasting mode rather than a limited-time event, and that it gives players a way to explore and progress outside the usual PvPvE extraction matches. It is due to arrive with the Symbiosis update on December 8, 2026.',
  },
  {
    q: 'What is Marathon Symbiosis?',
    a: 'Symbiosis is Marathon\'s December 8, 2026 update. Bungie says it brings the first permanent PvE experience, a refreshed Perimeter zone, a new Runner shell, a social space with a firing range, an experimental Team Deathmatch mode, and onboarding improvements.',
  },
];
