// lib/wardogs/season3Workbook.test.mjs
// Brief 622: the source-registry entry for the Swoleguy / Evo4Fun Season 3 workbook. Updated rows keep their old
// verified_source and get " | Update 2026-12-30: ..." appended, so the new entry must come first and match anywhere.
// The files carry no date: 2026-12-30 is the day Justin supplied them, so no string may show it "as of" that day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMBAT_SOURCES, combatSourceOf, publicSourceCredits } from './combatSource.js';
import { dataVintage, vintageTag, weaponVintages, tagPlan, combinedCredit } from './dataVintage.js';
import { wardogsClassification, noticeFreshness, combatAsOf, combatDateKind } from './freshnessState.js';
import { WARDOGS_FRESHNESS_COPY, PRICES_THROUGH } from './freshnessCopy.js';
import { hubTickerTiles } from './hubTicker.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MIG = path.join(ROOT, 'docs/migrations');
const SWOLE = 'Swoleguy in-game shooting-range ballistics testing (YouTube), released for community use, 2026-09-10, attributed, not owner-verified';
const sqlLiteral = (file, prefix) => {
  const sql = readFileSync(path.join(MIG, file), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('--')).join('\n');
  return [...new Set([...sql.matchAll(/'((?:[^']|'')*)'/g)].map((x) => x[1].replace(/''/g, "'")).filter((s) => s.startsWith(prefix)))];
};
const EVO_B = sqlLiteral('2026-11-07-wardogs-s2-apply-1-ballistics.sql', 'Evo4Fun in-game testing workbook (EVA WARDOGS)')[0];
const EVO_T = sqlLiteral('2026-11-07-wardogs-s2-apply-2-ttk.sql', 'Evo4Fun workbook shots-to-kill').filter((s) => !s.endsWith('%'));
// The line Brief 621 fixed for the appended update.
const LINE = 'Update 2026-12-30: Swoleguy / Evo4Fun Season 3 workbook (Google Sheets PDF exports: STATS, STK, FULL STK, Armor Break, TTK), supplied by Justin 2026-12-30, the files carry no date or patch label, attributed to the creator, not confirmed by Bulkhead';
const plus = (old) => old + ' | ' + LINE;
const S3 = { label: 'Season 3', patchKey: 'season-3', releasedAt: '2026-11-12' };
const NEW_CREDIT = 'Swoleguy / Evo4Fun Season 3 workbook (attributed)';
const rows = (w, vs, n = 3) => Array.from({ length: n }, (_, i) => ({ weapon_name: w, armor_tier: i, verified_source: vs }));
const FORBIDDEN = /verified|corrected|correction|instantly|in seconds|operator/i;

test('entry: first in the registry, unanchored, with the brief\'s names and the supply date', () => {
  const e = COMBAT_SOURCES[0];
  assert.equal(e.key, 'season3-workbook-2026-12-30');
  assert.equal(e.sourceName, 'Swoleguy / Evo4Fun Season 3 workbook');
  assert.equal(e.creditLabel, NEW_CREDIT);
  assert.equal(e.sourceDate, '2026-12-30');
  assert.equal(e.dateKind, 'supplied');
  assert.ok(!e.match.source.startsWith('^'), 'unanchored');
  assert.equal(COMBAT_SOURCES.filter((x) => x.dateKind).length, 1, 'only this entry is dated by its supply day');
});

test('(i) old text + the appended update resolves to the new entry; the old line alone keeps its old entry', () => {
  assert.ok(EVO_B && EVO_T.length === 2, 'Season 2 texts read from the committed apply SQL');
  for (const old of [SWOLE, EVO_B, ...EVO_T]) {
    assert.equal(combatSourceOf(plus(old)).key, 'season3-workbook-2026-12-30', old);
    assert.notEqual(combatSourceOf(old).key, 'season3-workbook-2026-12-30', old);
  }
  assert.equal(combatSourceOf(SWOLE).key, 'swoleguy-2026-09-10');
  assert.equal(combatSourceOf(EVO_B).key, 'evo4fun-2026-10-30');
  for (const t of EVO_T) assert.equal(combatSourceOf(t).key, 'evo4fun-2026-10-30');
  // the new pattern matches no current line, and not a look-alike without the update marker
  for (const other of [SWOLE, EVO_B, ...EVO_T, 'Swoleguy / Evo4Fun Season 3 workbook', 'Update 2026-12-31: Swoleguy / Evo4Fun Season 3 workbook',
    "Bulkhead's WARDOGS Season 02 Patch Notes (Steam, 2026-10-14)", 'Test Swoleguy fixture']) {
    assert.ok(!COMBAT_SOURCES[0].match.test(other), other);
  }
});

test('(ii) combined credit order: the new workbook first, then the Sep 10 load, then the 30/10/2026 sheet', () => {
  const all = [...rows('A', plus(SWOLE)), ...rows('B', SWOLE), ...rows('C', EVO_T[0])];
  const want = NEW_CREDIT + ' + Swoleguy in-game ballistics testing (attributed) + Evo4Fun in-game testing workbook, sheet dated 30/10/2026 (attributed)';
  assert.equal(combinedCredit(all), want);
  assert.deepEqual(publicSourceCredits(all), want.split(' + '));
  assert.equal(combinedCredit(rows('A', plus(EVO_T[1]))), NEW_CREDIT);
  // a weapon with old and new rows is updated: no tag, the new credit visible, both in the tooltip
  const v = dataVintage([...rows('M4', plus(EVO_T[0])), ...rows('M4', SWOLE)], S3);
  assert.equal(v.status, 'updated');
  assert.equal(vintageTag(v, S3), null);
  assert.equal(v.primaryCredit, NEW_CREDIT);
  assert.equal(v.creditLabel, NEW_CREDIT + ' + Swoleguy in-game ballistics testing (attributed)');
});

const ALL_COMBAT = 'Combat numbers come from the Swoleguy / Evo4Fun Season 3 workbook (attributed), supplied to us on December 30, 2026.';
const notice = (ttk) => {
  const c = wardogsClassification(ttk, S3);
  const f = noticeFreshness({ classification: c, latestPatch: S3 });
  const tile = hubTickerTiles({}, { eaLive: true, combatAsOf: combatAsOf(c), combatDateKind: combatDateKind(c) }).find((t) => t.key === 'status').label;
  return { c, f, t: WARDOGS_FRESHNESS_COPY[f.state](f), tile };
};

test('all updated: "supplied", never "as of" the supply day; partial: no forecast; tile says supplied', () => {
  const all = notice([...rows('A-91', plus(SWOLE)), ...rows('MP43', plus(EVO_T[0]))]);
  assert.equal(all.f.state, 'current');
  // Brief 624: the all-updated notice ends with the latest patch's price sentence, as the stale and partial ones do.
  assert.equal(all.t, "Combat numbers come from the Swoleguy / Evo4Fun Season 3 workbook (attributed), supplied to us on December 30, 2026. Prices and unlock costs follow Bulkhead's Season 02 and Season 03 patch notes and its Minor Balance Patch 0.31 and Minor Patch 0.3.3 notes where they state them.");
  assert.equal(all.t, ALL_COMBAT + ' ' + PRICES_THROUGH['season-3']);
  assert.equal(all.tile, 'Combat data supplied Dec 30, 2026');
  const part = notice([...rows('A-91', SWOLE), ...rows('M4', plus(EVO_T[0]))]);
  assert.equal(part.f.state, 'partial');
  assert.equal(part.t, "Combat numbers for 1 of 2 weapons come from the Swoleguy / Evo4Fun Season 3 workbook. 1 weapon still uses September 2026 data that predates the Season 3 patch of November 12, 2026: A-91. Prices and unlock costs follow Bulkhead's Season 02 and Season 03 patch notes and its Minor Balance Patch 0.31 and Minor Patch 0.3.3 notes where they state them.");
  assert.equal(part.tile, 'Combat data supplied Dec 30, 2026');
  // tags: only the still-old weapon
  const v = weaponVintages([...rows('A-91', SWOLE), ...rows('M4', plus(EVO_T[0]))], S3);
  assert.deepEqual(tagPlan(v, ['A-91', 'M4'], S3), { pageLine: null, tags: { 'A-91': 'Pre-Season 3 data' } });
  // no new row yet: the tile keeps "as of" (combatDateKind null for the dated sets)
  const today = notice([...rows('A-91', SWOLE), ...rows('M4', EVO_T[0])]);
  assert.equal(combatDateKind(today.c), null);
  assert.equal(today.tile, 'Combat data as of Oct 30, 2026');
  assert.ok(today.t.endsWith('Combat numbers are being updated.'), 'stale text unchanged');
});

test('(iii) the new strings: ASCII, none of the forbidden words, no "as of" the supply day, no 0.3.3 claim for the workbook', () => {
  const e = COMBAT_SOURCES[0];
  const all = notice(rows('A-91', plus(SWOLE)));
  const part = notice([...rows('A-91', SWOLE), ...rows('M4', plus(EVO_T[0]))]);
  // Brief 624: all.t now ends with the existing price sentence (which names 0.31 and 0.3.3 for prices only), so the
  // no-minor-patch check covers its combat sentence; the full text is checked for ASCII, forbidden words and forecasts.
  assert.ok(all.t.startsWith(ALL_COMBAT + ' '), all.t);
  const fresh = [e.creditLabel, e.sourceName, e.basis, e.attributedTo, ALL_COMBAT, all.tile, part.tile];
  for (const s of [...fresh, all.t, part.t]) {
    assert.ok(!/[^\x20-\x7e]/.test(s), 'ASCII: ' + s);
    assert.ok(!FORBIDDEN.test(s), 'forbidden word: ' + s);
    assert.ok(!/being updated|will be|coming soon/i.test(s), 'no forecast: ' + s);
  }
  for (const s of fresh) {
    assert.ok(!/as of/i.test(s), 'no "as of": ' + s);
    assert.ok(!/0\.3\.3|0\.31|minor patch/i.test(s), 'no minor-patch claim: ' + s);
  }
});
