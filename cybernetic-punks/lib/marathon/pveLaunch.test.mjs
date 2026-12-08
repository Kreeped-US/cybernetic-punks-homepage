// lib/marathon/pveLaunch.test.mjs
// Brief 521: the /marathon/pve launch-day flip. The countdown targets the developer-stated launch time,
// 10AM PT (2026-12-08T18:00:00Z), never shows a negative count, and after the flip no pre-launch pill,
// status line or "coming" wording remains, in the page, the FAQ, the metadata, the OG image or the
// Nightfall page's link to the hub. What is only known from developer text stays labelled as such.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadComponent, render } from '../games/jsxHarness.test-helper.mjs';
import { PVE_FAQ_ITEMS } from './pveFaq.js';

const SRC = readFileSync(new URL('../../app/marathon/pve/page.js', import.meta.url), 'utf8');
const OG = readFileSync(new URL('../../app/marathon/pve/opengraph-image.js', import.meta.url), 'utf8');
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&rsquo;|\u2019/g, "'").replace(/&mdash;/g, '-').replace(/&middot;/g, '.').replace(/\s+/g, ' ');

// Pre-launch wording that must be gone after the flip (case-insensitive).
const PRE = [/coming december/i, /pre-launch/i, /not live yet/i, /isn't out yet/i, /not yet live/i, /launching today/i,
  /days away/i, /\btomorrow\b/i, /run kits/i, /is coming/i, /until dec 8/i, /when symbiosis drops/i, /the day it drops/i,
  /cover at launch/i, /is due to arrive/i, /launches with/i];

async function pageAt(iso) {
  mock.timers.enable({ apis: ['Date'], now: Date.parse(iso) });
  try {
    const mod = await loadComponent('app/marathon/pve/page.js');
    return { mod, html: render(mod.default) };
  } finally { mock.timers.reset(); }
}

test('the countdown targets 10AM PT, 2026-12-08T18:00:00Z', () => {
  assert.ok(SRC.includes("const LAUNCH_ISO = '2026-12-08T18:00:00Z';"));
  assert.ok(!SRC.includes('2026-12-08T17:00:00Z'));
});

test('after launch: live status, no pre-launch pill or wording, no negative count', async () => {
  for (const iso of ['2026-12-08T18:00:00Z', '2026-12-08T21:00:00Z', '2027-01-20T12:00:00Z']) {
    const { html } = await pageAt(iso);
    const t = text(html);
    assert.ok(t.includes('LIVE SINCE DECEMBER 8, 2026'), iso + ': live pill');
    assert.ok(t.includes('Live now'), iso + ': live status line');
    for (const re of PRE) assert.ok(!re.test(t), iso + ': still shows ' + re);
    assert.ok(!/-\d+ days?/.test(t), iso + ': negative count');
  }
});

test('between 17:00Z and 18:00Z on December 8 the page does not yet say live', async () => {
  const t = text((await pageAt('2026-12-08T17:30:00Z')).html);
  assert.ok(!t.includes('Live now'));
  // The status line, not a countdown: a plain date, never "Launching today" or a day count.
  assert.ok(t.includes('Launches December 8, 2026'));
  assert.ok(!/launching today|days away|tomorrow/i.test(t));
});

test('developer-described mechanics stay labelled as not tested by us', async () => {
  const t = text((await pageAt('2026-12-08T21:00:00Z')).html);
  assert.ok(t.includes('NOT YET TESTED BY US'));
  assert.ok(t.includes('we have not tested it yet'));
  assert.ok(t.includes("What's still unknown"));
});

test('metadata, OG image, FAQ and the Nightfall link carry no pre-launch wording', async () => {
  const { mod } = await pageAt('2026-12-08T21:00:00Z');
  const meta = JSON.stringify(mod.metadata);
  for (const re of PRE) assert.ok(!re.test(meta), 'metadata: ' + re);
  assert.ok(meta.includes('Challenge Runs'));
  for (const re of PRE) assert.ok(!re.test(OG), 'og image: ' + re);
  for (const f of PVE_FAQ_ITEMS) for (const re of PRE) assert.ok(!re.test(f.q + ' ' + f.a), 'faq: ' + re + ' in ' + f.q);
  assert.ok(!PVE_FAQ_ITEMS.some((f) => /^When does/.test(f.q) || /getting a PvE/.test(f.q)));
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-08T21:00:00Z') });
  let nf;
  try { nf = text(render((await loadComponent('app/marathon/nightfall/page.js')).default)); } finally { mock.timers.reset(); }
  assert.ok(!nf.includes('Marathon PvE (Dec 8)'));
  assert.ok(nf.includes('Marathon PvE (live)'));
});
