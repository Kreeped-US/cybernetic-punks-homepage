// Remove when the Marathon stat tables are refreshed for 1.3.0 (set active to false, which hides the notice everywhere).
// lib/marathon/dataNotice.js
// Brief 529: Marathon Update 1.3.0 went live on 2026-12-08 while our weapon, shell, core, chip and implant
// tables, the stored builds and the live advisor still held pre-update data. Every surface that shows a
// Marathon build renders this one notice through components/marathon/MarathonDataNotice.js. Visible text
// only: no structured data, no time claim, no claim about when the update will be finished.

export const MARATHON_DATA_NOTICE = {
  active: true,
  patch: '1.3.0',
  since: '2026-12-08',
  text: "Heads up: Marathon Update 1.3.0 (December 8) changed many weapon, shell, core and chip values. Our stat tables are still being updated from Bungie's patch notes, so builds here may use pre-update numbers, and chip rarities may be out of date because Bungie now uses one rarity per chip.",
};
