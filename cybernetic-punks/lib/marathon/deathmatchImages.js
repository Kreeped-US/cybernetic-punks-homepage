// lib/marathon/deathmatchImages.js
// Brief 543 (2026-12-09): image slots for /marathon/modes/deathmatch. A slot renders ONLY when it is valid
// (see isValidSlot); otherwise it renders nothing at all (no box, no placeholder, no empty figure, no band
// heading). How to fill a slot: docs/deathmatch-image-slots.md. Files go in public/images/marathon/deathmatch/
// (the site convention, public/images/<area>/), so a filled src reads '/images/marathon/deathmatch/<file>.webp'.
//
// Brief 545 (2026-12-09): every slot has a kind.
//   - 'gameplay': our own in-game captures (credit "Taken by Justin, DATE"). Still EMPTY: the four weapon
//     card slots and shot-1..3 (the "From the match" band).
//   - 'promo': Bungie promotional images, which the operator stated on 2026-12-09 are free to use. A promo
//     slot is valid only if its caption starts with "Promotional art"; its credit names Bungie; it never
//     renders in the gameplay band and is never captioned as the mode or a shell. Filled: hero, banner,
//     art-1, art-2.
// maxDisplay: the widest the image may be shown, in CSS pixels (never wider than the file). The banner file
// is 1200 wide and shown at most 1000 wide; every other slot shows at most its own pixel width.

const PROMO_CAPTION = 'Promotional art, not gameplay footage.';
const PROMO_CREDIT = 'Bungie (promotional image)';

export const SLOTS = [
  { id: 'hero', kind: 'promo', where: 'hero, beside the H1 and quick answer (below them on narrow screens)', src: '/images/marathon/deathmatch/dm-hero.webp', alt: 'A hooded Runner in red and black aims a scoped rifle, with other Runners blurred in the background.', caption: PROMO_CAPTION, credit: PROMO_CREDIT, width: 690, height: 388, maxDisplay: 690 },
  { id: 'banner', kind: 'promo', where: 'full content width, between the comparison table and the power weapon cards', src: '/images/marathon/deathmatch/dm-banner.webp', alt: 'Three Runners in an industrial lounge: one aims a pistol across a table with a glowing cube while two others sit on a green bench holding weapons.', caption: PROMO_CAPTION, credit: PROMO_CREDIT, width: 1200, height: 675, maxDisplay: 1000 },
  { id: 'art-1', kind: 'promo', where: 'Marathon art band, first', src: '/images/marathon/deathmatch/dm-art-1.webp', alt: 'A Runner in a blue and purple suit with a glowing visor aims a weapon through rain and purple haze, with other Runners in the distance.', caption: PROMO_CAPTION, credit: PROMO_CREDIT, width: 700, height: 394, maxDisplay: 700 },
  { id: 'art-2', kind: 'promo', where: 'Marathon art band, second', src: '/images/marathon/deathmatch/dm-art-2.webp', alt: 'A close-up of a red Runner with a blue and purple visor, gripping a long weapon that runs across the frame.', caption: PROMO_CAPTION, credit: PROMO_CREDIT, width: 1000, height: 563, maxDisplay: 1000 },
  { id: 'weapon-tilt-shift', kind: 'gameplay', where: 'Tilt Shift power weapon card', src: null, alt: '', caption: '', credit: '', width: 800, height: 800, maxDisplay: 800 },
  { id: 'weapon-misery-disciple', kind: 'gameplay', where: 'Misery Disciple power weapon card', src: null, alt: '', caption: '', credit: '', width: 800, height: 800, maxDisplay: 800 },
  { id: 'weapon-maverick', kind: 'gameplay', where: 'Maverick power weapon card', src: null, alt: '', caption: '', credit: '', width: 800, height: 800, maxDisplay: 800 },
  { id: 'weapon-magnum-mc', kind: 'gameplay', where: 'Magnum MC power weapon card', src: null, alt: '', caption: '', credit: '', width: 800, height: 800, maxDisplay: 800 },
  { id: 'shot-1', kind: 'gameplay', where: 'From the match band, first', src: null, alt: '', caption: '', credit: '', width: 1600, height: 900, maxDisplay: 1600 },
  { id: 'shot-2', kind: 'gameplay', where: 'From the match band, second', src: null, alt: '', caption: '', credit: '', width: 1600, height: 900, maxDisplay: 1600 },
  { id: 'shot-3', kind: 'gameplay', where: 'From the match band, third', src: null, alt: '', caption: '', credit: '', width: 1600, height: 900, maxDisplay: 1600 },
];

export const SHOT_IDS = ['shot-1', 'shot-2', 'shot-3'];
export const ART_IDS = ['art-1', 'art-2'];
export const PROMO_CAPTION_PREFIX = 'Promotional art';

function filled(s) { return typeof s === 'string' && s.trim() !== ''; }
function num(n) { return typeof n === 'number' && isFinite(n) && n > 0; }

export function isValidSlot(slot) {
  if (!slot || !filled(slot.src) || !filled(slot.alt) || !filled(slot.credit) || !num(slot.width) || !num(slot.height)) return false;
  if (slot.kind !== 'gameplay' && slot.kind !== 'promo') return false;
  if (slot.kind === 'promo' && !(typeof slot.caption === 'string' && slot.caption.startsWith(PROMO_CAPTION_PREFIX))) return false;
  return true;
}

// The widest the slot may be shown: its maxDisplay, never more than its pixel width.
export function displayWidth(slot) {
  return num(slot.maxDisplay) ? Math.min(slot.maxDisplay, slot.width) : slot.width;
}

// The slot with this id, or null when it is missing, not valid, or (when kind is given) of another kind,
// so the caller renders nothing.
export function validSlot(slots, id, kind) {
  var s = (slots || []).find(function (x) { return x.id === id; });
  if (!isValidSlot(s)) return null;
  if (kind && s.kind !== kind) return null;
  return s;
}
