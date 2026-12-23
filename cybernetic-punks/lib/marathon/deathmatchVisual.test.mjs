// lib/marathon/deathmatchVisual.test.mjs
// Brief 543: the visual upgrade of /marathon/modes/deathmatch adds no facts. Tiles, the scoring diagram and
// the weapon cards rest on existing HOW_WE_KNOW rows, their badges are derived from those rows' source types,
// the plans render once as a timeline, and an image slot renders only when it is fully filled in.
// Brief 545: the slot tests now cover the slot kinds, the four filled promo slots (files, sizes, captions,
// credits, placements, no image effects) and the gameplay band with stubs.
// Brief 557: a sixth source type (evolved, DEVELOPER-STATED), 36 how-we-know rows and 12 plans.
// Brief 558: four observed rows dated 2026-12-16 (40 rows), and the plans intro names the one thing we have seen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import { SHELLS as MATCHUP_SHELLS } from '../matchups.js';
import { loadComponent, render } from '../games/jsxHarness.test-helper.mjs';
import * as D from './deathmatch.js';
import * as I from './deathmatchImages.js';

const IMAGES_PATH = fileURLToPath(new URL('./deathmatchImages.js', import.meta.url));
const decode = (h) => h.replace(/&#x27;|&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&mdash;/g, '—').replace(/&rarr;/g, '→');
const text = (h) => decode(h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const norm = (s) => s.replace(/'/g, '’');

async function page(slots) {
  const stubs = slots ? { '@/lib/marathon/deathmatchImages': "export * from '" + pathToFileURL(IMAGES_PATH).href + "';\nexport const SLOTS = " + JSON.stringify(slots) + ';\n' } : undefined;
  const mod = await loadComponent('app/marathon/modes/deathmatch/page.js', stubs ? { stubs } : undefined);
  return render(mod.default);
}
// The markup of the element that opens at the first match of `marker`, up to its matching close tag.
function block(html, marker) {
  const i = html.indexOf(marker);
  assert.ok(i >= 0, 'marker ' + marker);
  const start = html.lastIndexOf('<', i);
  const tag = html.slice(start + 1).match(/^[a-z0-9]+/)[0];
  let depth = 0;
  const re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g');
  re.lastIndex = start;
  let m;
  while ((m = re.exec(html))) {
    if (m[1]) depth--; else if (!m[0].endsWith('/>')) depth++;
    if (depth === 0) return html.slice(start, re.lastIndex);
  }
  throw new Error('unclosed ' + tag);
}
const badgeKeys = (h) => [...h.matchAll(/data-badge="([a-z]+)"/g)].map((m) => m[1]);
// Expected badges for rows, computed from each row's source type (never hand-typed per tile).
const expected = (rows) => ['confirmed', 'developer', 'observed'].filter((k) => rows.some((id) => D.TYPE_BADGE[D.rowById(id).type] === k));
const FORBIDDEN_TILE = /6v6|march|free-for-all|instantly|in seconds/i;

test('badge mapping: notes CONFIRMED, developer types DEVELOPER-STATED, operator OBSERVED; text always shown', () => {
  // Brief 590: the Update 1.3.0.1 notes type uses the existing CONFIRMED badge (no new badge).
  assert.deepEqual(D.TYPE_BADGE, { notes: 'confirmed', prelaunch: 'developer', article: 'developer', devupdate: 'developer', evolved: 'developer', operator: 'observed', notes_1301: 'confirmed' });
  assert.deepEqual(D.badgeForType('notes_1301'), D.BADGES.confirmed);
  assert.deepEqual(Object.keys(D.BADGES), ['confirmed', 'developer', 'observed'], 'still three badges');
  assert.deepEqual(Object.keys(D.TYPE_BADGE).sort(), Object.keys(D.SOURCE_TYPES).sort(), 'every source type has a badge');
  assert.equal(D.BADGES.confirmed.label, 'CONFIRMED');
  assert.equal(D.BADGES.developer.label, 'DEVELOPER-STATED');
  assert.equal(D.BADGES.observed.label, 'OBSERVED');
});

test('summary tiles: rows exist, badges derived from the rows, no forbidden word, before the first table', async () => {
  const html = await page();
  assert.deepEqual(D.TILES.map((t) => t.value), ['3v3', '25', '5 seconds', 'No loot loss', 'Unlimited respawns']);
  for (const t of D.TILES) {
    for (const id of t.rows) assert.ok(D.rowById(id), t.value + ': row ' + id);
    assert.deepEqual(D.badgesForRows(t.rows).map((b) => b.key), expected(t.rows), t.value + ': lib badges');
    const tile = block(html, 'data-tile="' + t.value + '"');
    assert.deepEqual(badgeKeys(tile), expected(t.rows), t.value + ': rendered badges');
    assert.ok(!FORBIDDEN_TILE.test(text(tile)), t.value + ': no forbidden word');
  }
  assert.deepEqual(expected(['pre_teams', 'obs_3v3']), ['developer', 'observed']);
  assert.deepEqual(expected(['rules']), ['confirmed']);
  assert.ok(html.indexOf('data-tiles') > html.indexOf('data-quick-answer') && html.indexOf('data-tiles') < html.indexOf('<table'));
});

test('legend twice, the how-we-know anchor, and the badge in each of the 41 source-type cells', async () => {
  const html = await page();
  assert.equal((html.match(/data-legend=""/g) || []).length, 2);
  assert.equal((html.match(/href="#how-we-know"/g) || []).length, 2);
  assert.equal((html.match(/id="how-we-know"/g) || []).length, 1);
  assert.ok(/<h2 id="how-we-know"[^>]*>How we know it<\/h2>/.test(html));
  const rows = [...html.matchAll(/<tr data-row="([a-z0-9_]+)">([\s\S]*?)<\/tr>/g)];
  assert.equal(rows.length, 41); // Brief 590: 40 + the notes_rotation row
  for (const [, id, inner] of rows) {
    const r = D.rowById(id);
    const cells = [...inner.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    assert.equal(cells.length, 4);
    assert.deepEqual(badgeKeys(cells[2]), [D.TYPE_BADGE[r.type]], id + ': one badge from the type');
    assert.ok(text(cells[2]).includes(norm(D.SOURCE_TYPES[r.type])), id + ': exact source-type text');
  }
  for (const l of D.LEGEND) assert.equal(text(html).split(norm(l.text)).length - 1, 2, 'legend text twice: ' + l.badge);
  // Brief 590 amendment: the CONFIRMED legend line names both patch notes, since a CONFIRMED row now cites 1.3.0.1.
  assert.deepEqual(D.LEGEND.map((l) => [l.badge, l.text]), [['confirmed', 'in Bungie’s Update 1.3.0 or 1.3.0.1 patch notes.'], ['developer', 'stated by the developers or Bungie in a post, not in the patch notes.'], ['observed', 'what we saw in game ourselves.']]);
});

test('comparison stays a table: 15 data cells, "Not stated" exactly where a cell has no rows', async () => {
  const html = await page();
  const table = block(html, 'data-comparison=""');
  const cells = [...table.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1]).trim());
  assert.equal(cells.length, 15);
  assert.deepEqual(cells, D.COMPARISON.flatMap((r) => r.cells.map((c) => norm(c.text))));
  D.COMPARISON.forEach((r) => r.cells.forEach((c) => assert.equal(c.text === 'Not stated', c.rows.length === 0)));
});

test('scoring diagram: original inline SVG with a title, real-text caption, rows exist, full-kill part DEVELOPER-STATED', async () => {
  const html = await page();
  const fig = block(html, 'data-scoring=""');
  assert.ok(fig.startsWith('<figure'));
  assert.ok(/<svg[^>]*role="img"[^>]*aria-labelledby="dm-scoring-title"/.test(fig));
  assert.ok(fig.includes('<title id="dm-scoring-title">' + D.SCORING.title + '</title>'));
  assert.ok(/<figcaption/.test(fig));
  assert.ok(!/<img|<image|xlink:href|src="|url\(/.test(fig), 'no external image or asset');
  const all = [...D.SCORING.steps, D.SCORING.branch, ...D.SCORING.caption];
  for (const s of all) for (const id of s.rows) assert.ok(D.rowById(id), 'row ' + id);
  assert.deepEqual(D.SCORING.steps.map((s) => s.label), ['Eliminate a hostile Runner', 'Fully killed, not just downed', 'Point scored']);
  assert.equal(D.SCORING.branch.label, 'Revived by a teammate: no point');
  for (const s of D.SCORING.steps) assert.ok(text(fig).includes(s.label));
  const fullKill = block(fig, 'data-caption-rows="pre_fullkill"');
  assert.deepEqual(badgeKeys(fullKill), ['developer']);
  assert.ok(text(fullKill).includes(norm(D.rowById('pre_fullkill').fact)));
  assert.deepEqual(badgeKeys(block(fig, 'data-step="2"')), ['developer']);
  assert.deepEqual(badgeKeys(block(fig, 'data-branch=""')), ['developer']);
  assert.deepEqual(badgeKeys(block(fig, 'data-caption-rows="score"')), ['confirmed']);
});

test('power weapon cards: four names, no numbers, CONFIRMED, a link only for Magnum MC (the base weapon page)', async () => {
  const html = await page();
  assert.deepEqual(D.POWER_WEAPONS.map((w) => w.name), ['Tilt Shift', 'Misery Disciple', 'Maverick', 'Magnum MC']);
  for (const w of D.POWER_WEAPONS) {
    const card = block(html, 'data-weapon="' + w.name + '"');
    const t = text(card);
    assert.ok(t.includes(w.name) && t.includes(D.POWER_WEAPON_LINE));
    assert.ok(!/\d/.test(t), w.name + ': no numbers in the card');
    assert.deepEqual(badgeKeys(card), ['confirmed']);
    const links = [...card.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]);
    assert.deepEqual(links, w.name === 'Magnum MC' ? ['/marathon/weapons/magnum-mc'] : [], w.name + ': links');
  }
  assert.ok(text(html).includes(norm(D.POWER_WEAPON_NOTE)));
});

test('plans timeline: each plan once, DEVELOPER PLAN twelve times with its when label, never CONFIRMED there', async () => {
  const html = await page();
  const t = text(html);
  const tl = block(html, 'data-timeline=""');
  for (const p of D.PLANS) {
    // Exactly once in the timeline. Some plan sentences ALSO appear word for word as a how-we-know fact or
    // inside a Q&A answer (since Brief 539), so page-wide the count is the timeline once plus those.
    assert.equal(text(tl).split(norm(p.text)).length - 1, 1, 'once in the timeline: ' + p.text.slice(0, 40));
    const elsewhere = [...D.HOW_WE_KNOW.map((r) => r.fact), ...D.QA.map((x) => x.a)].reduce((n, s) => n + (s.split(p.text).length - 1), 0);
    assert.equal(t.split(norm(p.text)).length - 1, 1 + elsewhere, 'page-wide: ' + p.text.slice(0, 40));
  }
  assert.equal(t.split('DEVELOPER PLAN').length - 1, 12);
  assert.equal(text(tl).split('DEVELOPER PLAN').length - 1, 12);
  for (const p of D.PLANS) assert.ok(text(tl).includes('DEVELOPER PLAN · ' + p.when.toUpperCase()), 'when label: ' + p.when);
  // Brief 557 Amendment 1: the first two labels are dated to the December 11 post.
  assert.deepEqual(D.PLANS.slice(0, 2).map((p) => p.when), ['December 11 to December 14, announced', 'Week of December 14, no exact day given']);
  assert.equal(badgeKeys(tl).length, 0, 'no source badge (and so no CONFIRMED) inside the timeline');
  assert.ok(text(html).includes('These are plans the developers described. They are not confirmed features, and we have not seen them in game, except the 45-minute map rotation we saw on December 16.'));
});

// --- Image slots (Brief 543; updated in Brief 545 for the slot kinds and the four filled promo slots) ---
const PROMO_IDS = ['hero', 'banner', 'art-1', 'art-2'];
const GAMEPLAY_IDS = ['weapon-tilt-shift', 'weapon-misery-disciple', 'weapon-maverick', 'weapon-magnum-mc', 'shot-1', 'shot-2', 'shot-3'];
const PROMO_FILES = { hero: ['dm-hero.webp', 690, 388], banner: ['dm-banner.webp', 1200, 675], 'art-1': ['dm-art-1.webp', 700, 394], 'art-2': ['dm-art-2.webp', 1000, 563] };
const SHELL_WORDS = [...MATCHUP_SHELLS.map((s) => s.toLowerCase()), 'assassin'];
const imgTags = (h) => [...h.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
const mainOf = (h) => h.slice(h.indexOf('<main'), h.indexOf('</main>') + 7);

// Pixel size from a WebP header (VP8, VP8L or VP8X), pure node, no dependency.
function webpSize(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  if (chunk === 'VP8L') { const b = buf.readUInt32LE(21); return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 }; }
  if (chunk === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
  throw new Error('unknown WebP chunk ' + chunk);
}

test('image slots: kinds, sizes and fill state (four promo slots filled, seven gameplay slots empty)', () => {
  assert.deepEqual(I.SLOTS.map((s) => s.id), ['hero', 'banner', 'art-1', 'art-2', ...GAMEPLAY_IDS]);
  for (const s of I.SLOTS) {
    const promo = PROMO_IDS.includes(s.id);
    assert.equal(s.kind, promo ? 'promo' : 'gameplay', s.id + ' kind');
    if (promo) {
      assert.equal(I.isValidSlot(s), true, s.id + ' filled');
      assert.deepEqual([s.width, s.height], PROMO_FILES[s.id].slice(1), s.id + ' size');
      assert.equal(s.src, '/images/marathon/deathmatch/' + PROMO_FILES[s.id][0]);
    } else {
      assert.equal(s.src, null, s.id);
      assert.equal(I.isValidSlot(s), false, s.id + ' empty');
      assert.deepEqual([s.width, s.height], s.id.startsWith('weapon-') ? [800, 800] : [1600, 900], s.id + ' size');
    }
  }
  assert.equal(I.displayWidth(I.SLOTS.find((s) => s.id === 'banner')), 1000, 'banner shown at most 1000 wide from the 1200 file');
  for (const id of ['hero', 'art-1', 'art-2']) { const s = I.SLOTS.find((x) => x.id === id); assert.equal(I.displayWidth(s), s.width, id + ' never wider than its file'); }
});

test('promo files: each exists, is 200 KB or less, and its WebP pixel size equals the slot size', () => {
  for (const id of PROMO_IDS) {
    const s = I.SLOTS.find((x) => x.id === id);
    const file = new URL('../../public' + s.src, import.meta.url);
    assert.ok(existsSync(file), id + ': file exists');
    const buf = readFileSync(file);
    assert.ok(buf.length <= 200 * 1024, id + ': ' + buf.length + ' bytes');
    assert.deepEqual(webpSize(buf), { w: s.width, h: s.height }, id + ': pixel size');
  }
});

test('filled slots: alt and caption name no mode or shell; promo caption and credit are fixed', () => {
  for (const s of I.SLOTS.filter((x) => I.isValidSlot(x))) {
    const words = (s.alt + ' ' + s.caption).toLowerCase();
    assert.ok(!words.includes('deathmatch'), s.id + ': no "deathmatch"');
    for (const w of SHELL_WORDS) assert.ok(!new RegExp('\\b' + w + '\\b').test(words), s.id + ': no shell name ' + w);
    if (s.kind === 'promo') {
      assert.ok(s.caption.startsWith('Promotional art'), s.id + ': caption');
      assert.equal(s.credit, 'Bungie (promotional image)', s.id + ': credit');
    }
  }
});

test('page with the four promo slots: 4 images in <main>, placements, no gameplay band, no images in the weapon cards', async () => {
  const html = await page();
  const main = mainOf(html);
  assert.equal(imgTags(main).length, 4);
  for (const id of PROMO_IDS) {
    const fig = block(main, 'data-slot="' + id + '"');
    assert.ok(fig.startsWith('<figure') && /<figcaption/.test(fig), id + ': figure with figcaption');
    assert.equal(imgTags(fig).length, 1);
    assert.ok(text(fig).includes('Promotional art, not gameplay footage.') && text(fig).includes('Credit: Bungie (promotional image)'));
  }
  assert.equal((html.match(/>Marathon art</g) || []).length, 1);
  assert.ok(text(html).includes('Promotional art from Bungie. These images are not gameplay from Deathmatch.'));
  const qa = html.indexOf('Questions and answers'), art = html.indexOf('data-art'), plans = html.indexOf('Developer-stated plans');
  assert.ok(qa < art && art < plans, 'the art band sits between the Q&A and the plans');
  const block1 = block(html, 'data-art=""');
  assert.ok(block1.includes('data-slot="art-1"') && block1.includes('data-slot="art-2"'));
  const comp = html.indexOf('data-comparison'), ban = html.indexOf('data-slot="banner"'), weapons = html.indexOf('Team Deathmatch power weapons');
  assert.ok(comp < ban && ban < weapons, 'the banner sits between the comparison and the weapon cards');
  assert.ok(html.indexOf('data-slot="hero"') < html.indexOf('<table'), 'hero image before the first table');
  assert.ok(block(html, 'data-hero-grid=""').includes('data-slot="hero"'));
  assert.ok(!/From the match/.test(html));
  for (const w of D.POWER_WEAPONS) assert.equal(imgTags(block(html, 'data-weapon="' + w.name + '"')).length, 0, w.name + ': no image');
  const hero = imgTags(block(html, 'data-slot="hero"'))[0];
  assert.ok(hero.includes('loading="eager"') && hero.includes('decoding="async"'));
  for (const id of ['banner', 'art-1', 'art-2']) assert.ok(imgTags(block(html, 'data-slot="' + id + '"'))[0].includes('loading="lazy"'), id + ' lazy');
});

test('images: width and height set, maxWidth equal to the display width, no effects, no text over an image', async () => {
  const html = await page();
  for (const id of PROMO_IDS) {
    const s = I.SLOTS.find((x) => x.id === id);
    const fig = block(html, 'data-slot="' + id + '"');
    const img = imgTags(fig)[0];
    assert.ok(img.includes('width="' + s.width + '"') && img.includes('height="' + s.height + '"'), id + ': width and height');
    const style = (img.match(/style="([^"]*)"/) || [])[1] || '';
    const figStyle = (fig.match(/^<figure[^>]*style="([^"]*)"/) || [])[1] || '';
    assert.ok(style.includes('max-width:' + I.displayWidth(s) + 'px'), id + ': img max-width ' + I.displayWidth(s));
    assert.ok(figStyle.includes('max-width:' + I.displayWidth(s) + 'px'), id + ': figure max-width');
    for (const st of [style, figStyle]) {
      assert.ok(!/opacity|filter|mix-blend-mode|mask|backdrop|grayscale|blur|linear-gradient|radial-gradient|inset/i.test(st), id + ': no effect in ' + st);
      assert.ok(!/position:\s*(absolute|relative|fixed)/.test(st), id + ': not a positioned wrapper');
    }
    // The only text in the figure is in its figcaption, after the image.
    const beforeCaption = fig.slice(0, fig.indexOf('<figcaption'));
    assert.equal(text(beforeCaption).trim(), '', id + ': no text beside or over the image');
    assert.ok(fig.indexOf('<img') < fig.indexOf('<figcaption'), id + ': caption below the image');
  }
  const heroImg = imgTags(block(html, 'data-slot="hero"'))[0];
  assert.ok(/box-shadow:0 0 18px rgba\(255,34,34,/.test(heroImg), 'hero glow is red, outer only');
  for (const id of ['banner', 'art-1', 'art-2']) assert.ok(/box-shadow:0 0 18px rgba\(255,255,255,0.12\)/.test(imgTags(block(html, 'data-slot="' + id + '"'))[0]), id + ': neutral glow');
});

const withSlots = (patch) => I.SLOTS.map((s) => (patch[s.id] ? Object.assign({}, s, patch[s.id]) : s));

test('stubs: a promo slot without the "Promotional art" caption renders nothing; no art heading when both art slots fail', async () => {
  const html = await page(withSlots({ hero: { caption: 'A hero image.' }, 'art-1': { caption: 'Gameplay.' }, 'art-2': { credit: '' } }));
  assert.ok(!/data-slot="hero"/.test(html), 'hero gone');
  assert.ok(!/data-slot="art-1"/.test(html) && !/data-slot="art-2"/.test(html));
  assert.ok(!/Marathon art/.test(html), 'no art heading');
  assert.ok(/data-slot="banner"/.test(html), 'the valid banner still renders');
  assert.equal(imgTags(mainOf(html)).length, 1);
});

test('stubs: the gameplay band takes gameplay slots only, and a promo slot never lands in it', async () => {
  const shot = { src: '/images/marathon/deathmatch/shot-2.webp', alt: 'Alt for shot-2', caption: 'Caption for shot-2', credit: 'Taken by Justin, 2026-12-09' };
  const html = await page(withSlots({ 'shot-2': shot, 'weapon-maverick': Object.assign({}, shot, { src: '/images/marathon/deathmatch/w.webp' }) }));
  assert.equal((html.match(/>From the match</g) || []).length, 1);
  const band = block(html, 'data-shots=""');
  assert.ok(band.includes('data-slot="shot-2"'));
  assert.ok(!/data-kind="promo"/.test(band), 'no promo slot in the gameplay band');
  assert.ok(!/data-kind="gameplay"/.test(block(html, 'data-art=""')), 'no gameplay slot in the art band');
  assert.ok(block(html, 'data-weapon="Maverick"').includes('data-slot="weapon-maverick"'), 'weapon image inside its card');
  const qa = html.indexOf('Questions and answers'), shots = html.indexOf('data-shots'), plans = html.indexOf('Developer-stated plans');
  assert.ok(qa < shots && shots < plans);
  // A promo-kind slot placed in a shot id still does not render in the gameplay band.
  const html2 = await page(withSlots({ 'shot-1': Object.assign({}, shot, { kind: 'promo', caption: 'Promotional art, not gameplay footage.' }) }));
  assert.ok(!/From the match/.test(html2) && !/data-slot="shot-1"/.test(html2));
  // A half-filled gameplay slot renders nothing.
  const html3 = await page(withSlots({ 'shot-3': Object.assign({}, shot, { alt: '' }) }));
  assert.ok(!/data-slot="shot-3"/.test(html3) && !/From the match/.test(html3));
});

test('still one H1 and one WebPage JSON-LD; no FAQPage; no external images', async () => {
  const html = await page();
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.equal(ld.length, 1);
  assert.equal(ld[0]['@type'], 'WebPage');
  assert.ok(!/x\.com|twitter\.com/.test(JSON.stringify(ld)));
  assert.ok(!/FAQPage/.test(html));
  assert.ok(!/src="https?:/.test(html), 'no external image or script source');
});
