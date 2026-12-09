// lib/marathon/deathmatchImages.js
// Brief 543 (2026-12-09): image slots for /marathon/modes/deathmatch. Every slot starts EMPTY (src null).
// A slot renders ONLY when src, alt and credit are non-empty strings and width and height are numbers;
// otherwise it renders nothing at all (no box, no placeholder, no empty figure, no band heading).
// How to fill a slot: docs/deathmatch-image-slots.md. Files go in public/images/marathon/deathmatch/ (the
// site convention, public/images/<area>/), so a filled src reads '/images/marathon/deathmatch/<file>.webp'.
// No Bungie promo art, no article banner.

export const SLOTS = [
  { id: 'hero', where: 'hero, beside the H1 and quick answer (below them on narrow screens)', src: null, alt: '', caption: '', credit: '', width: 1600, height: 900 },
  { id: 'weapon-tilt-shift', where: 'Tilt Shift power weapon card', src: null, alt: '', caption: '', credit: '', width: 800, height: 800 },
  { id: 'weapon-misery-disciple', where: 'Misery Disciple power weapon card', src: null, alt: '', caption: '', credit: '', width: 800, height: 800 },
  { id: 'weapon-maverick', where: 'Maverick power weapon card', src: null, alt: '', caption: '', credit: '', width: 800, height: 800 },
  { id: 'weapon-magnum-mc', where: 'Magnum MC power weapon card', src: null, alt: '', caption: '', credit: '', width: 800, height: 800 },
  { id: 'shot-1', where: 'From the match band, first', src: null, alt: '', caption: '', credit: '', width: 1600, height: 900 },
  { id: 'shot-2', where: 'From the match band, second', src: null, alt: '', caption: '', credit: '', width: 1600, height: 900 },
  { id: 'shot-3', where: 'From the match band, third', src: null, alt: '', caption: '', credit: '', width: 1600, height: 900 },
];

export const SHOT_IDS = ['shot-1', 'shot-2', 'shot-3'];

function filled(s) { return typeof s === 'string' && s.trim() !== ''; }
function num(n) { return typeof n === 'number' && isFinite(n) && n > 0; }

export function isValidSlot(slot) {
  return !!slot && filled(slot.src) && filled(slot.alt) && filled(slot.credit) && num(slot.width) && num(slot.height);
}

// The slot with this id, or null when it is missing or not valid (so the caller renders nothing).
export function validSlot(slots, id) {
  var s = (slots || []).find(function (x) { return x.id === id; });
  return isValidSlot(s) ? s : null;
}
