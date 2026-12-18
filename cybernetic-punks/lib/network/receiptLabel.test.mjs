// lib/network/receiptLabel.test.mjs
// Brief 568: the homepage receipt shows fixed labels, never the raw verified_source text.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { receiptLabels, receiptSourceClass, buildReceipt, RECEIPT_SOURCE_CLASSES, RECEIPT_FALLBACK, receiptCoversClaim, pickReceiptRow } from './receiptLabel.js';
import { loadComponent, render } from '../games/jsxHarness.test-helper.mjs';

// Shapes of the stored texts (weapon_stats, 2026-12-17 read), one per kind.
const ROW_130B = { name: 'Biotoxic Disinjector', damage: 12, damage_type: 'Toxic', verified_source: 'Bungie Update 1.3.0 patch notes (bungie.net, operator-pasted copy, 2026-12-08): damage 12 (beam mode, per tick). Other fields as last checked before 1.3.0: in-game weapon inspect (S2), stats confirmed.' };
const ROW_130C = { name: 'Magnum MC', damage: 43, damage_type: 'Kinetic', verified_source: 'Bungie Update 1.3.0 patch notes (bungie.net, copy supplied by the site owner, 2026-12-08): damage 43 and fire_rate 110. Other fields as last checked before 1.3.0: Bungie Update 1.1.0 patch notes.' };
const TEXTS = {
  official: [ROW_130B.verified_source, ROW_130C.verified_source, 'Bungie Update 1.1.0 patch notes', 'Bungie Update 1.1.5 patch notes (precision_multiplier, fire_rate)', '  bungie update 1.1.5 patch notes (damage, precision_multiplier); other fields Update 1.1.0'],
  other: [
    'owner in-game visual verification (Justin), S2 2026-08',
    'Confirmed in-game S2 (Justin)',
    'owner in-game observation (Justin), Bodycam Early Access, 2026-10-08',
    'range_meters 39 (falloff start at base range stat) per Bungie Update 1.1.9.2 patch notes (Steam, 2026-11-20). Other fields: owner in-game visual verification (Justin), S2 2026-08.',
    'operator-pasted copy',
    'Bungie said so on a stream, long after the patch notes',
    'patch notes',
    '', '   ', null, undefined, 42,
  ],
};
const ALL_LABELS = [...Object.values(RECEIPT_SOURCE_CLASSES), RECEIPT_FALLBACK].flatMap((l) => [l.source, l.check]);

test('official patch notes: text that starts by naming Bungie patch notes keeps "Traced to the official source"', () => {
  for (const t of TEXTS.official) {
    assert.equal(receiptSourceClass(t), 'official_patch_notes', t);
    assert.deepEqual(receiptLabels(t), { sourceClass: 'official_patch_notes', source: 'Bungie patch notes', check: 'Traced to the official source' });
  }
});

test('anything else falls back to the neutral pair', () => {
  for (const t of TEXTS.other) {
    assert.equal(receiptSourceClass(t), null, String(t));
    assert.deepEqual(receiptLabels(t), { sourceClass: null, source: 'Primary source on record', check: 'Checked against a primary source' });
  }
});

test('no label carries raw text, "operator", "in-game", a hand check or a banned word', () => {
  for (const l of ALL_LABELS) {
    assert.doesNotMatch(l, /operator|in-game|in game|by hand|justin|owner|verified|corrected|instantly|in seconds/i, l);
  }
  for (const t of [...TEXTS.official, ...TEXTS.other].filter((x) => typeof x === 'string' && x.trim())) {
    const out = receiptLabels(t);
    for (const v of [out.source, out.check]) {
      assert.ok(ALL_LABELS.includes(v), 'label comes from the fixed list');
      assert.notEqual(v, t.trim(), 'no raw text');
    }
  }
});

let Panel;
// The panel imports useState/useEffect; the stub hands it the same React instance the harness renders with.
const REACT_STUB = "import { createRequire } from 'node:module';\nconst R = createRequire(" + JSON.stringify(import.meta.url) + ")('react');\nexport const useState = R.useState;\nexport const useEffect = R.useEffect;\n";
before(async () => { Panel = (await loadComponent('components/network/ReceiptPanel.js', { stubs: { react: REACT_STUB } })).default; });

test('the panel renders a 130b-style and a 130c-style row with labels only, never the stored text', () => {
  for (const [row, slug] of [[ROW_130B, 'biotoxic-disinjector'], [ROW_130C, 'magnum-mc']]) {
    const html = render(Panel, { receipt: buildReceipt(row, slug) });
    assert.ok(html.includes('Bungie patch notes') && html.includes('Traced to the official source'), html);
    assert.ok(html.includes(row.name + ' deals ' + row.damage + ' damage per shot (' + row.damage_type + ' damage)'));
    assert.ok(html.includes('href="/marathon/weapons/' + slug + '"'));
    assert.doesNotMatch(html, /operator|in-game|by hand|site owner|bungie\.net|2026-12-08|Other fields/i);
    assert.equal((html.match(/class="receipt-line/g) || []).length, 3, 'same three rows: source, check, claim');
  }
  const other = render(Panel, { receipt: buildReceipt({ name: 'Longshot', damage: 70, damage_type: null, verified_source: 'owner in-game visual verification (Justin), S2 2026-08' }, 'longshot') });
  assert.ok(other.includes('Primary source on record') && other.includes('Checked against a primary source'));
  assert.doesNotMatch(other, /in-game|Justin|by hand|Verified/i);
});

test('source: neither the homepage nor the panel interpolates verified_source into the receipt', () => {
  const page = fs.readFileSync(new URL('../../app/page.js', import.meta.url), 'utf8');
  const fn = page.slice(page.indexOf('async function getReceipt'), page.indexOf('// -- STRUCTURED DATA'));
  assert.ok(fn.includes('return buildReceipt(r, slug);'));
  assert.doesNotMatch(fn, /source:\s*String\(r\.verified_source\)|Verified in-game|indexOf\('in-game'\)/);
  const panel = fs.readFileSync(new URL('../../components/network/ReceiptPanel.js', import.meta.url), 'utf8');
  assert.doesNotMatch(panel.replace(/^\s*\/\/.*$/gm, ''), /verified_source/);
  const lib = fs.readFileSync(new URL('./receiptLabel.js', import.meta.url), 'utf8');
  assert.doesNotMatch(lib.replace(/^\s*\/\/.*$/gm, ''), /source:\s*(row\.)?verifiedSource|source:\s*row\.verified_source/);
});

// --- Brief 571: the receipt row must cover the claim (damage) ---------------------------------------
// Stored texts as read on 2026-12-18 (weapon_stats, verified Marathon rows), plus Hardline PR after the
// planned SQL in docs/migrations/2026-12-18-marathon-hardline-pr-crit-multiplier.sql (not run).
const HARDLINE_AFTER_SQL = { name: 'Hardline PR', damage: 23, damage_type: 'Kinetic', verified_source: 'Bungie Update 1.3.0 patch notes (bungie.net, copy supplied by the site owner, 2026-12-08): precision_multiplier 1.3 (crit multiplier); the 1.3.0 aim assist and error cone changes are not in our fields yet; range_meters 39 per Bungie Update 1.1.9.2 patch notes (Steam, 2026-10-06); hipfire_spread, aim_assist and recoil are values from before 1.1.9.2; other fields as last checked before 1.3.0 (earlier hand check by the site owner, S2 2026-08).' };
const HARDLINE_NOW = { name: 'Hardline PR', damage: 23, damage_type: 'Kinetic', verified_source: 'range_meters 39 (falloff start at base range stat) per Bungie Update 1.1.9.2 patch notes (Steam, 2026-10-06). Other fields: owner in-game visual verification (Justin), S2 2026-08. hipfire_spread, aim_assist and recoil are pre-1.1.9.2 values that the patch changed in different units; unverified for 1.1.9.2.' };
const STRYDER = { name: 'Stryder M1T', damage: 32, damage_type: 'Kinetic', verified_source: 'Bungie Update 1.3.0 patch notes (bungie.net, copy supplied by the site owner, 2026-12-08): damage 32. Other fields as last checked before 1.3.0 (earlier hand check by the site owner, S2 2026-08).' };
const DEMOLITION = { name: 'Demolition HMG', damage: 27, damage_type: 'Kinetic', verified_source: 'Bungie Update 1.3.0 patch notes (bungie.net, copy supplied by the site owner, 2026-12-08): damage 27 and precision_multiplier 1.45 (crit multiplier). Other fields as last checked before 1.3.0 (earlier hand check by the site owner, S2 2026-08).' };
const NOT_COVERED = [
  HARDLINE_AFTER_SQL,
  HARDLINE_NOW,
  { name: 'Overrun AR', damage: 10, verified_source: 'Bungie Update 1.3.0 patch notes (bungie.net, operator-pasted copy, 2026-12-08): precision_multiplier 1.25 (crit multiplier). Not yet updated: damage and magazine_size (the notes give pre-patch figures of 10.5 and 25, which do not match our stored 10 and 20). Other fields as last checked before 1.3.0: Bungie Update 1.1.0 patch notes.' },
  { name: 'Impact HAR', damage: 24, verified_source: 'Bungie Update 1.3.0 patch notes (bungie.net, operator-pasted copy, 2026-12-08): precision_multiplier 1.4 (crit multiplier). Other fields as last checked before 1.3.0: In-game weapon inspect 2026-08-03 (owner-verified, re-confirmed).' },
  { name: 'V66 Lookout', damage: 26, verified_source: 'Bungie Update 1.1.0 patch notes' },
  { name: 'Misriah 2442', damage: 9, verified_source: 'Bungie Update 1.1.5 patch notes (precision_multiplier, fire_rate); damage unverified - see docs/HANDOFF.md shotgun scale' },
  { name: 'Ares RG', damage: 123, verified_source: 'owner in-game visual verification (Justin), S2 2026-08' },
  { name: 'Mismatch', damage: 44, verified_source: 'Bungie Update 1.3.0 patch notes (bungie.net, copy supplied by the site owner, 2026-12-08): damage 43 and fire_rate 110.' },
  { name: 'No damage', damage: null, verified_source: 'Bungie Update 1.3.0 patch notes: damage 43.' },
];
const COVERED = [
  ROW_130C, ROW_130B, STRYDER, DEMOLITION,
  { name: 'V22 Volt Thrower', damage: 15.4, verified_source: 'Bungie Update 1.3.0 patch notes (bungie.net, operator-pasted copy, 2026-12-08): damage 15.4. Not in our fields yet: the 1.3.0 tracking, projectile speed, damage falloff end, and aim assist and magnetism falloff range changes. Other fields as last checked before 1.3.0: owner in-game visual verification (Justin), 2026-09-25.' },
  { name: 'KKV-9SD', damage: 9, verified_source: 'Bungie Update 1.1.5 patch notes (damage, precision_multiplier) + 1.1.5.2 patch notes (magazine_size 28); other fields in-game S2' },
];

test('receipt coverage: rows whose source names damage in its lead clause qualify; the rest are skipped', () => {
  for (const r of COVERED) assert.equal(receiptCoversClaim(r), true, r.name);
  for (const r of NOT_COVERED) assert.equal(receiptCoversClaim(r), false, r.name);
});

test('Magnum MC still gets the receipt; a newer Hardline-style row (precision only, hedged) is skipped', () => {
  assert.equal(pickReceiptRow([ROW_130C, DEMOLITION, STRYDER]), ROW_130C);
  const picked = pickReceiptRow([HARDLINE_AFTER_SQL, ROW_130C, DEMOLITION]);
  assert.equal(picked, ROW_130C);
  const r = buildReceipt(picked, 'magnum-mc');
  assert.equal(r.claim, 'Magnum MC deals 43 damage per shot (Kinetic damage)');
  assert.equal(r.source, 'Bungie patch notes');
  assert.equal(r.check, 'Traced to the official source');
});

test('the claim and the label come from the same covered row; no covered row -> null (static fallback)', () => {
  const picked = pickReceiptRow([...NOT_COVERED, STRYDER, ROW_130C]);
  assert.equal(picked, STRYDER);
  assert.ok(buildReceipt(picked, 'stryder-m1t').claim.startsWith('Stryder M1T deals 32 damage'));
  assert.equal(pickReceiptRow(NOT_COVERED), null);
  assert.equal(pickReceiptRow([]), null);
  assert.equal(pickReceiptRow(null), null);
});

test('source: getReceipt reads a list and picks the covered row', () => {
  const page = fs.readFileSync(new URL('../../app/page.js', import.meta.url), 'utf8');
  const fn = page.slice(page.indexOf('async function getReceipt'), page.indexOf('// -- STRUCTURED DATA'));
  assert.ok(fn.includes('pickReceiptRow(res && res.data)'));
  assert.doesNotMatch(fn, /maybeSingle|\.limit\(1\)/);
});
