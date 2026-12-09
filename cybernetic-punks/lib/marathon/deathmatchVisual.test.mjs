// lib/marathon/deathmatchVisual.test.mjs
// Brief 543: the visual upgrade of /marathon/modes/deathmatch adds no facts. Tiles, the scoring diagram and
// the weapon cards rest on existing HOW_WE_KNOW rows, their badges are derived from those rows' source types,
// the plans render once as a timeline, and an image slot renders only when it is fully filled in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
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
  assert.deepEqual(D.TYPE_BADGE, { notes: 'confirmed', prelaunch: 'developer', article: 'developer', devupdate: 'developer', operator: 'observed' });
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

test('legend twice, the how-we-know anchor, and the badge in each of the 24 source-type cells', async () => {
  const html = await page();
  assert.equal((html.match(/data-legend=""/g) || []).length, 2);
  assert.equal((html.match(/href="#how-we-know"/g) || []).length, 2);
  assert.equal((html.match(/id="how-we-know"/g) || []).length, 1);
  assert.ok(/<h2 id="how-we-know"[^>]*>How we know it<\/h2>/.test(html));
  const rows = [...html.matchAll(/<tr data-row="([a-z0-9_]+)">([\s\S]*?)<\/tr>/g)];
  assert.equal(rows.length, 24);
  for (const [, id, inner] of rows) {
    const r = D.rowById(id);
    const cells = [...inner.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    assert.equal(cells.length, 4);
    assert.deepEqual(badgeKeys(cells[2]), [D.TYPE_BADGE[r.type]], id + ': one badge from the type');
    assert.ok(text(cells[2]).includes(norm(D.SOURCE_TYPES[r.type])), id + ': exact source-type text');
  }
  for (const l of D.LEGEND) assert.equal(text(html).split(norm(l.text)).length - 1, 2, 'legend text twice: ' + l.badge);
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

test('plans timeline: each plan once, DEVELOPER PLAN five times, never CONFIRMED there', async () => {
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
  assert.equal(t.split('DEVELOPER PLAN').length - 1, 5);
  assert.equal(text(tl).split('DEVELOPER PLAN').length - 1, 5);
  assert.equal(badgeKeys(tl).length, 0, 'no source badge (and so no CONFIRMED) inside the timeline');
  assert.ok(text(html).includes('These are plans the developers described. They are not confirmed features, and we have not seen them in game.'));
});

test('image slots: all empty by default, so no <img>, no figure and no "From the match" heading', async () => {
  assert.equal(I.SLOTS.length, 8);
  assert.deepEqual(I.SLOTS.map((s) => s.id), ['hero', 'weapon-tilt-shift', 'weapon-misery-disciple', 'weapon-maverick', 'weapon-magnum-mc', 'shot-1', 'shot-2', 'shot-3']);
  for (const s of I.SLOTS) {
    assert.equal(s.src, null, s.id);
    assert.equal(I.isValidSlot(s), false, s.id);
    assert.deepEqual([s.width, s.height], s.id.startsWith('weapon-') ? [800, 800] : [1600, 900], s.id + ' size');
  }
  const html = await page();
  assert.ok(!/<img/.test(html));
  assert.ok(!/data-slot=/.test(html));
  assert.ok(!/From the match/.test(html));
  assert.ok(!/data-shots/.test(html));
});

const fill = (id, extra) => Object.assign({}, I.SLOTS.find((s) => s.id === id), { src: '/images/marathon/deathmatch/' + id + '.webp', alt: 'Alt for ' + id, caption: 'Caption for ' + id, credit: 'Taken by Justin, 2026-12-09' }, extra || {});

test('image slots: filled hero, one weapon and one shot render as figures with alt, caption and credit', async () => {
  const slots = I.SLOTS.map((s) => (['hero', 'weapon-maverick', 'shot-2'].includes(s.id) ? fill(s.id) : s));
  const html = await page(slots);
  assert.equal((html.match(/<img /g) || []).length, 3);
  for (const id of ['hero', 'weapon-maverick', 'shot-2']) {
    const fig = block(html, 'data-slot="' + id + '"');
    const s = slots.find((x) => x.id === id);
    assert.ok(fig.startsWith('<figure'));
    assert.ok(fig.includes('src="/images/marathon/deathmatch/' + id + '.webp"') && fig.includes('alt="Alt for ' + id + '"'));
    assert.ok(fig.includes('width="' + s.width + '"') && fig.includes('height="' + s.height + '"'));
    assert.ok(fig.includes('loading="' + (id === 'hero' ? 'eager' : 'lazy') + '"'));
    assert.ok(/<figcaption/.test(fig) && text(fig).includes('Caption for ' + id) && text(fig).includes('Credit: Taken by Justin, 2026-12-09'));
  }
  assert.ok(block(html, 'data-weapon="Maverick"').includes('data-slot="weapon-maverick"'), 'weapon image inside its card');
  assert.equal((html.match(/>From the match</g) || []).length, 1);
  const qaEnd = html.indexOf('Questions and answers'), shots = html.indexOf('data-shots'), plans = html.indexOf('Developer-stated plans');
  assert.ok(qaEnd < shots && shots < plans, 'the band sits between the Q&A and the plans');
  assert.ok(html.indexOf('data-slot="hero"') < html.indexOf('<table'), 'hero image in the hero');
});

test('image slots: a slot missing alt or credit (or with no size) renders nothing', async () => {
  const slots = I.SLOTS.map((s) => {
    if (s.id === 'hero') return fill('hero', { alt: '' });
    if (s.id === 'weapon-tilt-shift') return fill('weapon-tilt-shift', { credit: '' });
    if (s.id === 'shot-1') return fill('shot-1', { credit: '   ' });
    if (s.id === 'shot-3') return fill('shot-3', { width: null });
    return s;
  });
  const html = await page(slots);
  assert.ok(!/<img/.test(html));
  assert.ok(!/data-slot=/.test(html));
  assert.ok(!/From the match/.test(html), 'no band heading when no shot is valid');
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
