// lib/marathon/rangeOpticNotice.test.mjs
// Brief 588: the dated Update 1.3.0.1 Range notice. It is on exactly the Magnum MC and M77 Assault Rifle weapon pages
// and on no other weapon page (the KKV-9SD page shows no Range label; the M77 Omnipositor is a unique and left out),
// no four-part version number appears anywhere else in the page code or in other public source, the notice has no
// forbidden words, and the provenance badge for these two pages is unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';
import { loadComponent, render } from '../games/jsxHarness.test-helper.mjs';
import * as N from './updateNotices.js';
import RangeOpticNotice from '../../components/marathon/RangeOpticNotice.js';
import { provenanceBadge } from './provenanceBadge.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const src = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const decode = (h) => h.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const text = (h) => decode(h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const FOUR_PART = /\b\d+\.\d+\.\d+\.\d+\b/g;

const KEYS = ['/marathon/weapons/magnum-mc', '/marathon/weapons/m77-assault-rifle'];
const TEXT = "Bungie's Update 1.3.0.1 notes (December 15) say that the zoom level of an optics mod was unintentionally raising the Range stat on the KKV, Magnum and M77, and that this was fixed. The notes give no numbers and do not name variants. We have not re-checked this page's Range value since that fix, so treat it as last checked before December 15.";

test('config: patch 1.3.0.1, since 2026-12-22, active, exactly the two weapon pages, the agreed text', () => {
  const n = N.RANGE_OPTIC_NOTICE;
  assert.equal(n.patch, '1.3.0.1');
  assert.equal(n.since, '2026-12-22');
  assert.equal(n.active, true);
  assert.deepEqual(n.keys, KEYS);
  assert.equal(n.text, TEXT);
  assert.ok(!/verified|corrected|instantly|in seconds/i.test(n.text), 'no forbidden words');
  assert.equal(N.noticeLabel(n.since), 'UPDATE NOTE, DECEMBER 22, 2026');
});

test('lookup: the two pages only; no other weapon page, no unique, and the 1.3.0 notices are unchanged', () => {
  for (const k of KEYS) assert.equal(N.findRangeOpticNotice(k), N.RANGE_OPTIC_NOTICE, k);
  for (const k of ['/marathon/weapons/kkv-9sd', '/marathon/weapons/demolition-hmg', '/marathon/weapons/stryder-m1t',
    '/marathon/weapons/magnum', '/marathon/weapons/m77', '/marathon/uniques/m77-omnipositor', '/marathon/weapons/magnum-mc/',
    '/marathon/weapons', '', undefined, null]) {
    assert.equal(N.findRangeOpticNotice(k), null, String(k));
  }
  // The two pages carry no 1.3.0 notice, and no 1.3.0 notice key is a Range notice key.
  for (const k of KEYS) assert.equal(N.findUpdateNotice(k), null, k);
  assert.equal(N.UPDATE_NOTICES.length, 13);
  for (const u of N.UPDATE_NOTICES) assert.equal(u.patch, '1.3.0');
  for (const u of N.UPDATE_NOTICES) assert.ok(!KEYS.includes(u.key), u.key);
});

test('render: label and text on the two keys; nothing for any other key or when inactive', () => {
  for (const k of KEYS) {
    const html = render(RangeOpticNotice, { noticeKey: k });
    const t = text(html);
    assert.ok(html.includes('role="note"') && html.includes('data-update-notice="1.3.0.1"'), k);
    assert.ok(t.includes('UPDATE NOTE, DECEMBER 22, 2026'), k + ': label');
    assert.ok(t.includes(TEXT), k + ': text');
    assert.deepEqual(t.match(FOUR_PART), ['1.3.0.1'], k + ': one four-part version, in the text');
    assert.ok(!/verified|corrected|instantly|in seconds/i.test(t), k + ': no forbidden words');
    assert.ok(!html.includes('ld+json') && !html.includes('<a '), k + ': no structured data, no link');
  }
  for (const k of ['/marathon/weapons/kkv-9sd', '/marathon/uniques/m77-omnipositor', '/marathon/weapons/demolition-hmg', undefined]) {
    assert.equal(render(RangeOpticNotice, { noticeKey: k }), '', String(k));
  }
  const saved = N.RANGE_OPTIC_NOTICE.active;
  N.RANGE_OPTIC_NOTICE.active = false;
  try { assert.equal(render(RangeOpticNotice, { noticeKey: KEYS[0] }), ''); } finally { N.RANGE_OPTIC_NOTICE.active = saved; }
});

// Rows as read from weapon_stats (Brief 587, 2026-12-22): only the fields WeaponDetailClient reads for these checks.
const MAGNUM_SRC = 'Bungie Update 1.3.0 patch notes (bungie.net, copy supplied by the site owner, 2026-12-08): damage 43 and fire_rate 110. Other fields as last checked before 1.3.0: Bungie Update 1.1.0 patch notes.';
const M77_SRC = 'Bungie Update 1.3.0 patch notes (bungie.net, operator-pasted copy, 2026-12-08): damage 15 and precision_multiplier 1.35 (crit multiplier). Other fields as last checked before 1.3.0: owner in-game visual verification (Justin), S2 2026-08.';
const PAGES = [
  { slug: 'magnum-mc', weapon: { name: 'Magnum MC', weapon_type: 'Pistol', damage: 43, fire_rate: 110, range_rating: 'Mid' }, src: MAGNUM_SRC },
  { slug: 'm77-assault-rifle', weapon: { name: 'M77 Assault Rifle', weapon_type: 'Assault Rifle', damage: 15, precision_multiplier: 1.35, range_rating: 'Flex' }, src: M77_SRC },
  { slug: 'kkv-9sd', weapon: { name: 'KKV-9SD', weapon_type: 'SMG', range_rating: null, damage: 9 }, src: 'Bungie Update 1.1.5 patch notes (damage, precision_multiplier) + 1.1.5.2 patch notes (magazine_size 28); other fields in-game S2' },
];
// sha256 of JSON.stringify(provenanceBadge(true, src)) at HEAD cf34596e, before this change.
const BADGE_SHA = 'ce7230435fc78b3952030ba9c9670d8a43d4507a881c398f51476632e7ad9f1a';

// WeaponDetailClient imports the JSX ProvenanceBadge; the harness compiles only the target file, so the real badge
// component (and its real tier module) is compiled first and handed in through a stub that re-exports it.
async function loadWeaponClient() {
  globalThis.__B588_TIERS = await loadComponent('components/network/confidenceTiers.js');
  const tiers = 'export const CONFIDENCE_TIERS = globalThis.__B588_TIERS.CONFIDENCE_TIERS;\nexport const TierIcon = globalThis.__B588_TIERS.TierIcon;\n';
  globalThis.__B588_BADGE = (await loadComponent('components/marathon/ProvenanceBadge.js', { stubs: { '@/components/network/confidenceTiers': tiers } })).default;
  return loadComponent('app/marathon/weapons/[slug]/WeaponDetailClient.js', { stubs: { '@/components/marathon/ProvenanceBadge': 'export default globalThis.__B588_BADGE;\n' } });
}

test('weapon page: the notice sits above Combat Stats on the two pages; the KKV-9SD page shows no Range label and no notice', async () => {
  const mod = await loadWeaponClient();
  for (const p of PAGES) {
    const key = '/marathon/weapons/' + p.slug;
    const has = N.findRangeOpticNotice(key) !== null;
    const notice = has ? (await import('react')).createElement(RangeOpticNotice, { noticeKey: key }) : null;
    const html = render(mod.default, { weapon: p.weapon, provenance: provenanceBadge(true, p.src), weaponName: p.weapon.name, slug: p.slug,
      metaTier: null, uniques: [], dexterPicks: [], articles: [], otherWeapons: [], faqItems: [], updateNotice: null, rangeNotice: notice });
    const at = html.indexOf('data-update-notice="1.3.0.1"');
    if (p.slug === 'kkv-9sd') {
      assert.equal(at, -1, 'kkv: no notice');
      assert.ok(!/>Range</.test(html), 'kkv: no Range label');
      continue;
    }
    assert.ok(at > 0 && at < html.indexOf('Combat Stats'), p.slug + ': notice above Combat Stats');
    assert.ok(/>Range</.test(html), p.slug + ': Range label shown');
    assert.deepEqual(text(html).match(FOUR_PART), ['1.3.0.1'], p.slug + ': no other four-part version on the page');
  }
});

test('provenance badge for the two pages is unchanged, and the badge markup is the same with and without the notice', async () => {
  const mod = await loadWeaponClient();
  const R = await import('react');
  for (const p of PAGES.slice(0, 2)) {
    const b = provenanceBadge(true, p.src);
    assert.equal(createHash('sha256').update(JSON.stringify(b)).digest('hex'), BADGE_SHA, p.slug);
    const key = '/marathon/weapons/' + p.slug;
    const props = { weapon: p.weapon, provenance: b, weaponName: p.weapon.name, slug: p.slug, metaTier: null, uniques: [], dexterPicks: [],
      articles: [], otherWeapons: [], faqItems: [], updateNotice: null };
    const a = render(mod.default, Object.assign({}, props, { rangeNotice: R.createElement(RangeOpticNotice, { noticeKey: key }) }));
    const z = render(mod.default, Object.assign({}, props, { rangeNotice: null }));
    const badges = (h) => (h.match(/Partially verified/g) || []).length;
    assert.ok(badges(z) > 0, p.slug + ': badge shown');
    assert.equal(badges(a), badges(z), p.slug + ': same badge count');
    // Removing the notice block gives back the page without it, byte for byte.
    const start = a.indexOf('<div style="padding-top:28px"><div role="note" data-update-notice="1.3.0.1"');
    assert.ok(start > 0, p.slug + ': notice wrapper found');
    const n = render(RangeOpticNotice, { noticeKey: key });
    const wrapped = '<div style="padding-top:28px">' + n + '</div>';
    assert.equal(a.slice(start, start + wrapped.length), wrapped);
    assert.equal(a.slice(0, start) + a.slice(start + wrapped.length), z, p.slug + ': only the notice differs');
  }
  // The badge logic and the page's badge call are untouched by the wiring.
  assert.ok(src('app/marathon/weapons/[slug]/page.js').includes('var provenance = provenanceBadge(weapon.verified, weapon.verified_source);'));
});

test('no four-part version number anywhere else: page code and every other public source file', () => {
  for (const rel of ['app/marathon/weapons/[slug]/page.js', 'app/marathon/weapons/[slug]/WeaponDetailClient.js', 'components/marathon/RangeOpticNotice.js', 'components/marathon/UpdateNotice.js']) {
    const s = src(rel);
    const hits = s.match(FOUR_PART) || [];
    assert.ok(hits.every((v) => v === '1.3.0.1'), rel + ': ' + hits.join(','));
    // In the page code 1.3.0.1 is named only in the Brief 588 comments.
    for (const line of s.split(/\r?\n/)) if (line.includes('1.3.0.1')) assert.ok(/Brief 588/.test(line), rel + ': ' + line.trim());
  }
  // 1.3.0.1 appears in no other app, components or lib source file (tests excluded), and in updateNotices.js only
  // inside the Brief 588 block at its end. Brief 590 allows exactly the Deathmatch data file and its page, which cite
  // the 1.3.0.1 notes for the map rotation timer (their test files are already excluded by the walk).
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|jsx|mjs)$/.test(f) && !/\.test(-helper)?\.mjs$/.test(f)) files.push(p); } };
  for (const d of ['app', 'components', 'lib']) walk(join(ROOT, d));
  const allowed = new Set(['lib/marathon/updateNotices.js', 'components/marathon/RangeOpticNotice.js', 'app/marathon/weapons/[slug]/page.js', 'app/marathon/weapons/[slug]/WeaponDetailClient.js', 'lib/marathon/deathmatch.js', 'app/marathon/modes/deathmatch/page.js']);
  for (const p of files) {
    const rel = relative(ROOT, p).split(sep).join('/');
    if (allowed.has(rel)) continue;
    assert.ok(!readFileSync(p, 'utf8').includes('1.3.0.1'), rel + ' mentions 1.3.0.1');
  }
  const lib = src('lib/marathon/updateNotices.js');
  assert.ok(lib.indexOf('1.3.0.1') > lib.indexOf('// Brief 588 (2026-12-22)'), 'updateNotices.js: 1.3.0.1 only in the Brief 588 block');
});

test('JSON-LD and dates untouched by the wiring', () => {
  for (const rel of ['app/marathon/weapons/[slug]/page.js', 'app/marathon/weapons/[slug]/WeaponDetailClient.js']) {
    for (const l of src(rel).split(/\r?\n/).filter((x) => /RangeOpticNotice|rangeNotice|Brief 588/.test(x))) {
      assert.ok(!/dateModified|lastmod|updated_at|ld\+json/.test(l), rel + ': ' + l.trim());
    }
  }
  assert.ok(!/RangeOptic|RANGE_OPTIC|1\.3\.0\.1/.test(src('lib/sitemap/eligible.js')), 'sitemap does not read the notice');
});
