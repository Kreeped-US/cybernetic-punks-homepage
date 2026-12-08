// lib/marathon/pveFaq.test.mjs
// /marathon/pve (2026-10-15): the CONFIRMED card quotes Bungie's exact Sep 14 wording; the three FAQ Q&As
// render visibly from PVE_FAQ_ITEMS. Doctrine A1 (no FAQPage markup) is DONE (Brief 491, 2026-12-03): the
// page emits no FAQPage JSON-LD and the pveFaqSchema helper is gone; test (c) guards that, replacing the
// old 958-character production pin. The title, meta, OG, twitter and canonical strings are pinned as a
// regression guard; the Oct 20 freeze that first pinned them ended
// 2026-10-23, and Brief 376 (2026-11-12) updated them to the Expedition text. Brief 490 (2026-12-03) changed
// only "Critical Incidents" to "Challenge Runs" in the meta description; OG and twitter did not contain it.
// Brief 521 (launch day): the pins below carry the launch-day text; "Run Kits" is gone from the description.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as PVE_FAQ from './pveFaq.js';
import { loadComponent, render } from '../games/jsxHarness.test-helper.mjs';

const { PVE_FAQ_ITEMS } = PVE_FAQ;

const SRC = readFileSync(new URL('../../app/marathon/pve/page.js', import.meta.url), 'utf8');

test('(a) CONFIRMED card quotes Bungie exactly, with attribution; the misquote is gone', () => {
  assert.ok(SRC.includes('Bungie said it would provide \\"a new way to explore, progress, and engage with the world beyond traditional PvPvE extraction gameplay.\\"'));
  assert.ok(!SRC.includes('a new way to explore and progress beyond the traditional PvPvE extraction loop'));
  assert.ok(!SRC.includes('Bungie frames it as'));
});

test('(b) visible FAQ renders all 3 Q&As from PVE_FAQ_ITEMS', () => {
  assert.equal(PVE_FAQ_ITEMS.length, 3);
  assert.ok(SRC.includes("import { PVE_FAQ_ITEMS } from '@/lib/marathon/pveFaq';"));
  assert.ok(SRC.includes('{PVE_FAQ_ITEMS.map(function (item) {'));
  assert.ok(SRC.includes('<h3 style={{ fontSize: 14, fontWeight: 800, color: \'#fff\', margin: \'0 0 6px\', lineHeight: 1.4 }}>{item.q}</h3>'));
  assert.ok(SRC.includes('lineHeight: 1.65 }}>{item.a}</p>'));
  // No second copy of the FAQ text left in the page.
  for (const f of PVE_FAQ_ITEMS) assert.ok(!SRC.includes(f.q), 'question not duplicated inline: ' + f.q);
});

// Brief 491 (doctrine A1): no FAQPage JSON-LD on the page, and the helper that built it is gone.
test('(c) no FAQPage JSON-LD; pveFaqSchema removed; the visible FAQ still renders', async () => {
  assert.equal(PVE_FAQ.pveFaqSchema, undefined);
  assert.ok(!SRC.includes('pveFaqSchema'));
  assert.ok(!SRC.includes("'FAQPage'"));
  const html = render((await loadComponent('app/marathon/pve/page.js')).default);
  const types = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])['@type']);
  assert.deepEqual(types, ['BreadcrumbList']);
  assert.ok(!html.includes('FAQPage'));
  assert.ok(!html.includes('acceptedAnswer'));
  for (const f of PVE_FAQ_ITEMS) assert.ok(html.includes(f.q), 'visible question: ' + f.q);
});

// Regression guard (was the Oct 20 FREEZE pin; the freeze ended 2026-10-23). Strings as set by Brief 376.
test('(d) title, meta, OG, twitter, canonical pinned (regression guard)', () => {
  for (const s of [
    "title: { absolute: 'Marathon PvE: Expedition, Everything We Know (Symbiosis, December 8) | Cybernetic Punks' },",
    "description: \"Marathon's first permanent PvE mode, Expedition, launched with the Symbiosis update on December 8, 2026. Bungie has described its structure: Run Series, Challenge Runs and Flash Boosts. Here is what Bungie has said, what is still unknown, and what we will add as we test it. Sourced.\",",
    'alternates: { canonical: PAGE_URL },',
    "title: \"Marathon's First PvE, Expedition, Is Live -- Everything We Know\",",
    "description: \"Marathon's first permanent PvE mode, Expedition, launched with Symbiosis on December 8, 2026. What Bungie has described, the honest unknowns, and what we will add as we test it.\",",
    "card: 'summary_large_image',",
    "site: '@Cybernetic87250',",
    "title: \"Marathon PvE: Expedition Is Live (Symbiosis, December 8)\",",
    "description: \"Marathon's first permanent PvE mode, Expedition, launched with Symbiosis on December 8, 2026. What Bungie has described + honest unknowns.\",",
  ]) assert.ok(SRC.includes(s), s);
  assert.ok(SRC.includes("const PAGE_URL = 'https://cyberneticpunks.com/marathon/pve';"));
});

test('new strings are ASCII', () => {
  assert.ok(!/[^\x00-\x7f]/.test(readFileSync(new URL('./pveFaq.js', import.meta.url), 'utf8')));
  for (const f of PVE_FAQ_ITEMS) assert.ok(!/[^\x00-\x7f]/.test(f.q + f.a));
});
