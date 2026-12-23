// lib/marathon/deathmatch.test.mjs
// Brief 539: /marathon/modes/deathmatch. Every fact has a how-we-know row, every unsourced cell says
// "Not stated", the quick answer and metadata carry no plans, 6v6 / March / Free-for-All appear only in the
// allowed places with "the developers said", no FAQPage or Question/Answer markup, fixed dates, the sitemap
// entry and the links exist, and no forbidden string (the Crew Up code, map names) appears.
// Brief 557: the December 11 post "From Symbiosis to Evolved" adds a source type, 12 rows, 5 questions, plans,
// unknowns and a change-log entry; map names may now appear, but only in the sourced, attributed places.
// Amendment 1 (2026-12-16): the wording built on the post is dated to it (no "currently", "next week", "goes live").
// Brief 558: four observed rows dated 2026-12-16, the sentences that point to them, and three aged lines.
// Brief 590: a seventh source type (the Update 1.3.0.1 notes), one row, one Q&A sentence, the unknowns line and a
// 2026-12-23 change-log entry. 1.3.0.1 is the only four-part version number allowed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { loadComponent, render } from '../games/jsxHarness.test-helper.mjs';
import * as D from './deathmatch.js';

const require = createRequire(import.meta.url);
const React = require('react');
const { renderToString } = require('react-dom/server');

const LIB_PATH = fileURLToPath(new URL('./deathmatch.js', import.meta.url));
const PAGE_SRC = readFileSync(new URL('../../app/marathon/modes/deathmatch/page.js', import.meta.url), 'utf8');
const LIB_SRC = readFileSync(new URL('./deathmatch.js', import.meta.url), 'utf8');
const OG_SRC = readFileSync(new URL('../../app/marathon/modes/deathmatch/opengraph-image.js', import.meta.url), 'utf8');
const code = (s) => s.replace(/^\s*\/\/.*$/gm, '');
const ELIG = readFileSync(new URL('../sitemap/eligible.js', import.meta.url), 'utf8');

const decode = (h) => h.replace(/&#x27;|&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&mdash;/g, '—').replace(/&rarr;/g, '→');
const text = (h) => decode(h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const norm = (s) => s.replace(/'/g, '’');
// The markup of the element that opens at the first match of marker, up to its matching close tag.
function block2(html, marker) {
  const i = html.indexOf(marker);
  const start = html.lastIndexOf('<', i);
  const tag = html.slice(start + 1).match(/^[a-z0-9]+/)[0];
  let depth = 0;
  const re = new RegExp('<(/?)' + tag + '\\b[^>]*>', 'g');
  re.lastIndex = start;
  let m;
  while ((m = re.exec(html))) { if (m[1]) depth--; else if (!m[0].endsWith('/>')) depth++; if (depth === 0) return html.slice(start, re.lastIndex); }
  throw new Error('unclosed ' + tag);
}
const ld = (h) => [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

async function page(stubs) {
  const mod = await loadComponent('app/marathon/modes/deathmatch/page.js', stubs ? { stubs } : undefined);
  return { mod, html: render(mod.default) };
}

const ALLOWED_TYPES = [
  'Confirmed in Bungie Update 1.3.0 notes',
  'Developer-stated before launch (Future of Marathon, Part 2)',
  "Developer-stated (Marathon Development Team, 'Symbiosis - Deathmatch BETA' article on X)",
  'Observed in game by Justin',
  'Bungie dev update (Nightfall Refresh and Symbiosis, September 14, 2026)',
  "Developer-stated (Marathon, 'From Symbiosis to Evolved' on X, December 11, 2026)",
  'Confirmed in Bungie Update 1.3.0.1 notes',
];

test('facts snapshot: the how-we-know rows, exact text and source type', () => {
  assert.deepEqual(D.HOW_WE_KNOW.map((r) => [r.id, r.type, r.fact]), [
    ['pvp', 'notes', 'Deathmatch Beta is a competitive PvP mode in which crews fight rival Runner crews.'],
    ['beta', 'notes', 'The mode is labelled a Beta.'],
    ['rules', 'notes', 'There is no loot loss, and respawns are unlimited.'],
    ['score', 'notes', 'You score by eliminating hostile Runners, and the first to the max score wins.'],
    ['power', 'notes', 'Four power weapon variants were added for Team Deathmatch: Tilt Shift, Misery Disciple, Maverick and Magnum MC.'],
    ['pre_teams', 'prelaunch', 'Before launch, the developers said teams of 3 play to 25 points.'],
    ['pre_fullkill', 'prelaunch', 'Before launch, the developers said a Runner must be fully killed to score, so reviving a downed teammate denies the other team the point.'],
    ['pre_kits', 'prelaunch', 'Before launch, the developers said players choose from a selection of kits.'],
    ['pre_respawn', 'prelaunch', 'Before launch, the developers said respawns were set to 5 seconds.'],
    ['pre_beta', 'prelaunch', 'Before launch, the developers described the mode as a beta that player feedback would shape.'],
    ['obs_3v3', 'operator', 'Matches were 3v3.'],
    ['obs_25', 'operator', 'The score to win was 25.'],
    ['obs_respawn', 'operator', 'Respawns took 5 seconds.'],
    ['obs16_rotation', 'operator', 'On December 16 we saw a map rotation of 45 minutes.'],
    ['obs16_ffa', 'operator', 'On December 16 we did not see Free-for-All in the live Deathmatch mode list.'],
    ['obs16_3v3', 'operator', 'On December 16 we saw 3v3 as the only team size available.'],
    ['obs16_locked', 'operator', 'On December 16 we saw that loadouts were still locked at match start.'],
    ['intro', 'article', 'The developers describe Deathmatch as the introductory mode of the Symbiosis PvP beta, which begins December 8, and as a PvP-centric space to practice with the sandbox or test combat skills.'],
    ['locked', 'article', 'The developers said loadouts were locked at match start. We saw that this was still the case on December 16.'],
    ['plan_loadouts', 'article', 'The developers said they plan to let players change loadouts mid-match.'],
    ['plan_ffa', 'article', 'The developers said Free-for-All is planned for later in Symbiosis.'],
    ['plan_6v6', 'article', 'The developers said they are actively playtesting 6v6 Deathmatch for a March release and will share more details.'],
    ['plan_maps', 'article', 'The developers said more maps are planned for March.'],
    ['plan_spawns', 'article', 'The developers said they are watching player and power weapon spawns on each map during the beta and will adjust them.'],
    ['openplay', 'notes', 'Bungie listed Open Play Week as December 8 to December 15: everything Symbiosis offered, including the new Bishop shell, was open to all players, and players who bought Marathon afterward would keep the items and progression they unlocked.'],
    ['crewup', 'notes', 'Bungie lists the Crew Up event as December 8 to December 22: play Expedition with friends to complete challenges and earn cosmetic rewards.'],
    ['expedition', 'notes', 'Expedition is a multi-run, multi-crew PvE roguelite: you complete Crew Objectives and exfil successfully to complete a run.'],
    ['extraction', 'devupdate', 'Bungie describes Extraction as traditional PvPvE extraction gameplay.'],
    ['ev_alltest', 'evolved', 'The developers said in their December 11 post that all maps would be enabled for a map test from Friday, December 11 to Monday, December 14, and that map availability might be tweaked during the Beta.'],
    ['ev_rotation', 'evolved', 'The developers said in their December 11 post that each map was then in rotation for 90 minutes, and that this shortens to 45 minutes per map starting the following week, the week of December 14. The post gives no exact day. We saw 45-minute rotations on December 16.'],
    ['ev_marsh', 'evolved', 'The developers said in their December 11 post that the shorter map rotation would also change the Night/Day Marsh rotation rate in Extraction.'],
    ['ev_ffa', 'evolved', 'The developers said Free-for-All would put you against 5 other Runners (6 in total), with the first to 25 kills winning, that it would be available on all 3v3 maps, and that it would go live mid-Symbiosis. No date was given. It was not in the live mode list when we checked on December 16.'],
    ['ev_inferno', 'evolved', 'The developers said Inferno is a Team Deathmatch variant with damage multiplied by 3, and that it would go live at the end of Symbiosis. No date was given.'],
    ['ev_deadeye', 'evolved', 'The developers said Deadeye is a Free-for-All variant for 6 Runners: each has a Maverick revolver that kills with one headshot, with 3 rounds loaded and 3 in reserve, ammo can be looted from bodies, and the knife is the fallback. They said it would go live at the end of Symbiosis. No date was given.'],
    ['ev_map5', 'evolved', 'The developers said Map 5 would join the 3v3 pool in March.'],
    ['ev_6v6', 'evolved', 'The developers said 6v6 would arrive in March, with different points of interest from 3v3 on Perimeter, Dire Marsh, Outpost and Map 5.'],
    ['ev_byog', 'evolved', 'The developers said a Bring Your Own Gear variant would arrive in March, in which players would put their own gear on the line in 3v3.'],
    ['ev_qol', 'evolved', 'The developers said March would also bring mid-match Shell swapping, Loadout swapping and a map playlist.'],
    ['ev_ranked', 'evolved', 'The developers said Ranked Deathmatch, as a variant of Bring Your Own Gear, was planned beyond March with no firm timeline.'],
    ['ev_cryo', 'evolved', 'The developers said Cryo Archive as a selectable Deathmatch arena was planned beyond March with no firm timeline.'],
    ['notes_rotation', 'notes_1301', 'Bungie’s Update 1.3.0.1 notes list the map rotation timer as 45 minutes, down from 90.'],
  ]);
  assert.deepEqual(Object.values(D.SOURCE_TYPES), ALLOWED_TYPES);
  for (const r of D.HOW_WE_KNOW) assert.ok(r.source && r.date, r.id + ': source and date');
});

test('every fact on the page has a how-we-know row, rendered in the table', async () => {
  const ids = new Set(D.HOW_WE_KNOW.map((r) => r.id));
  assert.equal(ids.size, D.HOW_WE_KNOW.length, 'ids unique');
  const used = [...D.QA, ...D.PLANS].flatMap((x) => x.rows).concat(D.COMPARISON.flatMap((r) => r.cells.flatMap((c) => c.rows)), D.AGREEMENT_ROWS);
  for (const id of used) assert.ok(ids.has(id), 'row exists: ' + id);
  for (const x of [...D.QA, ...D.PLANS]) assert.ok(x.rows.length > 0, 'answer or plan rests on a row: ' + (x.q || x.text));
  const { html } = await page();
  const t = text(html);
  for (const r of D.HOW_WE_KNOW) {
    assert.ok(html.includes('data-row="' + r.id + '"'), 'table row rendered: ' + r.id);
    assert.ok(t.includes(norm(r.fact)), 'fact text rendered: ' + r.id);
    assert.ok(t.includes(norm(D.SOURCE_TYPES[r.type])), 'source type rendered: ' + r.id);
  }
});

test('every comparison cell is sourced, or says "Not stated"', async () => {
  for (const row of D.COMPARISON) {
    assert.equal(row.cells.length, D.COMPARISON_COLUMNS.length);
    for (const c of row.cells) {
      if (c.rows.length === 0) assert.equal(c.text, 'Not stated', row.label);
      else assert.notEqual(c.text, 'Not stated', row.label);
    }
  }
  const { html } = await page();
  const table = html.split('data-comparison=""')[1].split('</table>')[0];
  const cells = [...table.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1]).trim());
  assert.equal(cells.length, D.COMPARISON.length * 3);
  for (const c of cells) assert.ok(c.length > 0, 'no empty cell');
  assert.ok(text(html).includes(norm(D.COMPARISON_SOURCE)), 'source line under the table');
});

test('the quick answer comes before the first table, says PvP, and equals the meta and OG text', async () => {
  const { mod, html } = await page();
  const qa = html.indexOf('data-quick-answer');
  assert.ok(qa > 0 && qa < html.indexOf('<table'), 'quick answer before the first table');
  assert.ok(D.QUICK_ANSWER.includes('PvP'));
  assert.equal(D.QUICK_ANSWER.split(/(?<=\.)\s/).length, 2, 'two sentences');
  assert.equal(mod.metadata.description, D.QUICK_ANSWER);
  assert.equal(mod.metadata.openGraph.description, D.QUICK_ANSWER);
  assert.equal(mod.metadata.twitter.description, D.QUICK_ANSWER);
  const head = [D.QUICK_ANSWER, D.PAGE_TITLE, D.H1, mod.metadata.title.absolute, mod.metadata.openGraph.title, mod.metadata.twitter.title, OG_SRC];
  for (const s of head) assert.ok(!/6v6|march|free-for-all|\bplan/i.test(s), 'no plans in: ' + s.slice(0, 60));
  assert.equal(mod.metadata.title.absolute, 'Marathon Deathmatch Beta: Rules, Respawns, Power Weapons and What We Do Not Know Yet');
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, 'one H1');
  assert.ok(text(html).includes('Marathon Deathmatch (Beta)'));
});

test('the fourteen Q&A headings exist exactly once, in order', async () => {
  const want = [
    'What is Marathon Deathmatch?',
    'Do you respawn in Marathon Deathmatch?',
    'Is there loot loss in Marathon Deathmatch?',
    'How many players are on a team in Marathon Deathmatch?',
    'What is the score to win in Marathon Deathmatch?',
    'Marathon Deathmatch vs Extraction: what is the difference?',
    'What power weapons are in Marathon Deathmatch?',
    'Is there 6v6 Deathmatch in Marathon?',
    'Is there free-for-all in Marathon Deathmatch?',
    'How long are Marathon Deathmatch map rotations?',
    'What is Inferno in Marathon Deathmatch?',
    'What is Deadeye in Marathon Deathmatch?',
    'What is Bring Your Own Gear in Marathon Deathmatch?',
    'Will Marathon Deathmatch get a ranked mode?',
  ];
  assert.deepEqual(D.QA.map((x) => x.q), want);
  const { html } = await page();
  const h3 = [...html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => text(m[1]).trim());
  assert.deepEqual(h3, want);
  for (const x of D.QA) assert.equal(text(html).split(norm(x.a)).length - 1, 1, 'answer rendered once: ' + x.q);
});

test('JSON-LD: one WebPage block, no FAQPage or Question/Answer, bungie.net notes cited, no X link', async () => {
  const { html } = await page();
  const blocks = ld(html);
  assert.equal(blocks.length, 1);
  const wp = blocks[0];
  assert.equal(wp['@type'], 'WebPage');
  assert.equal(wp.dateModified, D.CONTENT_CHANGED);
  assert.equal(wp.datePublished, '2026-12-09');
  assert.equal(wp.headline, D.PAGE_TITLE);
  assert.equal(wp.description, D.QUICK_ANSWER);
  assert.equal(wp.isBasedOn.url, 'https://www.bungie.net/News/Article/marathon_update_1_3_0');
  assert.deepEqual(wp.publisher, { '@type': 'Organization', name: 'Cybernetic Punks', url: 'https://cyberneticpunks.com' });
  const all = JSON.stringify(blocks);
  assert.ok(!/FAQPage|"Question"|"Answer"|acceptedAnswer|x\.com|twitter\.com/.test(all));
  assert.ok(!/FAQPage|acceptedAnswer|itemtype/i.test(html + code(PAGE_SRC)));
});

test('6v6, March and Free-for-All appear only in the allowed places, each with "the developers said"', async () => {
  const RE = /6v6|march|free-for-all/gi;
  const allowed = [
    ...D.QA.slice(7).map((x) => x.q + ' ' + x.a),
    ...D.PLANS.map((p) => p.text),
    ...D.HOW_WE_KNOW.map((r) => r.fact),
    ...D.CHANGE_LOG.map((c) => c.text),
  ];
  // Brief 558: our own December 16 observation of the mode list, and its change-log entry, are ours, not the
  // developers'. They must say so instead.
  const ours = [D.rowById('obs16_ffa').fact, D.CHANGE_LOG[2].text];
  for (const s of ours) assert.ok(/December 16/.test(s) && /\bwe (saw|did not see)\b/.test(s), 'our observation, dated: ' + s.slice(0, 70));
  for (const s of allowed) if (!ours.includes(s) && RE.test(s)) { RE.lastIndex = 0; assert.ok(/the developers said/i.test(s), 'attributed: ' + s.slice(0, 70)); }
  RE.lastIndex = 0;
  // Brief 557: the plan "when" labels and the unknowns may name them too (a time label or an open question is
  // not a claim). They are counted below but need no attribution.
  const labels = [...D.PLANS.map((p) => p.when), ...D.UNKNOWNS];
  // Everywhere else in the data: none.
  const elsewhere = [D.QUICK_ANSWER, D.PAGE_TITLE, D.H1, D.AGREEMENT_LINE, D.COMPARISON_SOURCE,
    ...D.QA.slice(0, 7).flatMap((x) => [x.q, x.a]), ...D.COMPARISON.flatMap((r) => [r.label, ...r.cells.map((c) => c.text)]),
    ...D.HOW_WE_KNOW.flatMap((r) => [r.source, r.date])];
  for (const s of elsewhere) assert.ok(!/6v6|march|free-for-all/i.test(s), 'not allowed here: ' + s.slice(0, 70));
  // The rendered page has exactly as many occurrences as the allowed data holds (no stray copy in markup).
  const { html } = await page();
  const count = (s) => (s.match(/6v6|march|free-for-all/gi) || []).length;
  assert.equal(count(text(html)), [...allowed, ...labels].reduce((n, s) => n + count(s), 0));
  assert.ok(!/6v6|march|free-for-all/i.test(code(PAGE_SRC)), 'no literal in the page code');
});

test('change log, fixed date constants, sitemap entry and links', async () => {
  // Brief 557: the newest entry is 2026-12-16 (Brief 578: 2026-12-22; Brief 590: now 2026-12-23), and CONTENT_CHANGED (sitemap lastmod, WebPage dateModified)
  // equals the newest change-log date. FACTS_UPDATED and DATE_PUBLISHED stay 2026-12-09.
  assert.equal(D.CHANGE_LOG[0].date, '2026-12-23');
  const dates = D.CHANGE_LOG.map((c) => c.date);
  assert.deepEqual([...dates].sort().reverse(), dates, 'newest first');
  assert.equal(D.CONTENT_CHANGED, dates[0], 'lastmod constant equals the newest change-log date');
  assert.ok(D.CHANGE_LOG[D.CHANGE_LOG.length - 1].text.startsWith('Page created from the Bungie Update 1.3.0 patch notes'), 'the first entry is kept, oldest last');
  for (const [k, v] of [['FACTS_UPDATED', '2026-12-09'], ['CONTENT_CHANGED', '2026-12-23'], ['DATE_PUBLISHED', '2026-12-09']]) {
    assert.equal(D[k], v, k);
    assert.ok(LIB_SRC.includes('export const ' + k + " = '" + v + "';"), k + ' is a fixed string');
  }
  assert.ok(D.CONTENT_CHANGED >= D.FACTS_UPDATED);
  assert.ok(!/new Date\(|Date\.now\(/.test(code(PAGE_SRC) + code(LIB_SRC)));
  const line = ELIG.split(/\r?\n/).find((l) => l.includes("[BASE + '/marathon/modes/deathmatch',"));
  assert.ok(line && line.includes('DEATHMATCH_CONTENT_CHANGED'), 'sitemap line reads the constant');
  assert.ok(!/['"]\d{4}-\d{2}-\d{2}['"]/.test(line), 'no quoted date literal on the sitemap line');
  assert.ok(ELIG.includes("import { CONTENT_CHANGED as DEATHMATCH_CONTENT_CHANGED } from '@/lib/marathon/deathmatch';"));
  const { html } = await page();
  assert.ok(html.includes('href="/marathon/guides/pvp"'), 'link to the PvP guide');
  assert.ok(html.includes('href="/marathon/pve"') && html.includes('href="/marathon/nightfall"'));
  assert.ok(text(html).includes('Checked against the sources on 2026-12-09.'));
  const pve = render((await loadComponent('app/marathon/pve/page.js')).default);
  assert.ok(pve.includes('href="/marathon/modes/deathmatch"'), '/marathon/pve links to the new page');
  // Brief 541: the link sits under "What we'll add next", so its label says the mode already launched.
  assert.ok(text(pve).includes('Deathmatch Beta, launched December 8'), 'pve link label reads as launched');
});

test('no forbidden string: the Crew Up code, redeem wording, map or kit names, time claims', async () => {
  const { mod, html } = await page();
  const hay = html + JSON.stringify(mod.metadata) + OG_SRC + PAGE_SRC + JSON.stringify(D);
  for (const re of [/DMA-T7Y-XJL/i, /redeem/i, /Night Marsh/, /Reservoir/, /Burrows/, /Sponsored Kit/i, /instantly/i, /in seconds/i, /verified/i, /corrected/i]) {
    assert.ok(!re.test(hay), 'forbidden: ' + re);
  }
  // Brief 558: no four-part version number anywhere (page, data, code, OG image): only 1.3.0 is sourced.
  // Brief 590: the Update 1.3.0.1 notes are now a source, so 1.3.0.1 is the one four-part number allowed.
  const fourPart = (hay + LIB_SRC).match(/\b\d+\.\d+\.\d+\.\d+\b/g) || [];
  assert.ok(fourPart.length > 0 && fourPart.every((v) => v === '1.3.0.1'), 'only 1.3.0.1 as a four-part version number: ' + [...new Set(fourPart)].join(','));
  // Brief 557: map names appear only where the December 11 post names them: its rows, the plans and Q&A that
  // rest on those rows, and the change log. Everywhere else (page code, metadata, other data): none.
  const MAPS = /Perimeter|Dire Marsh|Outpost|Cryo Archive|Night\/Day Marsh/g;
  const evRows = new Set(D.HOW_WE_KNOW.filter((r) => r.type === 'evolved').map((r) => r.id));
  const placed = [...D.HOW_WE_KNOW.filter((r) => evRows.has(r.id)).map((r) => r.fact),
    ...D.PLANS.filter((p) => p.rows.some((id) => evRows.has(id))).map((p) => p.text),
    ...D.QA.filter((x) => x.rows.some((id) => evRows.has(id))).map((x) => x.a), D.CHANGE_LOG[3].text];
  const n = (s) => (s.match(MAPS) || []).length;
  const allData = [...D.HOW_WE_KNOW.map((r) => r.fact), ...D.PLANS.map((p) => p.text), ...D.QA.map((x) => x.a), ...D.CHANGE_LOG.map((c) => c.text)];
  assert.equal(allData.reduce((a, s) => a + n(s), 0), placed.reduce((a, s) => a + n(s), 0), 'map names only in the placed strings');
  for (const s of placed) if (n(s)) assert.ok(/the developers said|they said/i.test(s), 'map name attributed: ' + s.slice(0, 60));
  assert.equal(n(text(html)), placed.reduce((a, s) => a + n(s), 0), 'rendered once per placed occurrence');
  for (const s of [code(PAGE_SRC), OG_SRC, JSON.stringify(mod.metadata), D.QUICK_ANSWER, ...D.UNKNOWNS, ...D.TILES.map((t) => t.label + t.value), ...D.HOW_WE_KNOW.map((r) => r.source)]) assert.equal(n(s), 0, 'no map name in: ' + s.slice(0, 50));
});

test('Brief 557: the December 11 post rows, badge, numbers and wording', async () => {
  const ev = D.HOW_WE_KNOW.filter((r) => r.type === 'evolved');
  assert.equal(ev.length, 12);
  assert.equal(D.SOURCE_TYPES.evolved, "Developer-stated (Marathon, 'From Symbiosis to Evolved' on X, December 11, 2026)");
  assert.deepEqual(D.badgeForType('evolved'), D.BADGES.developer, 'DEVELOPER-STATED badge, computed from the type');
  for (const r of ev) {
    assert.ok(r.fact.startsWith('The developers said'), r.id + ': attributed');
    assert.equal(r.date, '2026-12-11');
    assert.ok(r.source.includes('From Symbiosis to Evolved'), r.id + ': source names the post');
  }
  // Only numbers the post gives (plus the 3v3 and 6v6 team sizes and the existing ones in older rows).
  const ALLOWED_NUMS = new Set(['11', '14', '90', '45', '5', '6', '25', '3', '3v3', '6v6']);
  const nums = (s) => (s.match(/\d+v\d+|\d+/g) || []);
  // Brief 558: the two exact sentences that point to our December 16 checks are ours, so they are set aside first.
  const OURS = ['We saw 45-minute rotations on December 16.', 'It was not in the live mode list when we checked on December 16.'];
  // Brief 590: the sentence from the Update 1.3.0.1 notes (December 15) is not from the post, so it is set aside too.
  const NOTES_1301 = 'Bungie’s Update 1.3.0.1 notes (December 15) list the map rotation timer as 45 minutes, down from 90.';
  assert.equal(D.QA[9].a.split(NOTES_1301).length - 1, 1, 'the 1.3.0.1 sentence is in the rotation answer once');
  assert.ok(D.QA[9].a.endsWith(NOTES_1301 + ' ' + OURS[0]), 'the notes sentence comes just before our December 16 sighting');
  assert.ok(D.QA[9].rows.includes('notes_rotation'), 'the rotation answer rests on the notes row');
  const fromPost = [...ev.map((r) => r.fact), ...D.QA.slice(8).map((x) => x.a), ...D.PLANS.filter((p) => p.rows.some((id) => id.startsWith('ev_'))).map((p) => p.text + ' ' + p.when), D.CHANGE_LOG[3].text]
    .map((s) => [...OURS, NOTES_1301].reduce((t, o) => t.split(o).join(''), s));
  for (const s of fromPost) for (const x of nums(s)) assert.ok(ALLOWED_NUMS.has(x), 'number ' + x + ' in: ' + s.slice(0, 60));
  // No calendar date past the week of December 14 anywhere in the text built on the post.
  for (const s of fromPost) assert.ok(!/December (1[5-9]|2\d|3[01])|January|February/.test(s), 'no invented date: ' + s.slice(0, 60));
  // Amendment 1: every time-relative statement is dated to the post. The two rewritten answers are included.
  const dated = [...fromPost, D.QA[7].a, D.QA[8].a, ...D.PLANS.map((p) => p.text + ' ' + p.when), ...D.UNKNOWNS];
  for (const s of dated) assert.ok(!/\bcurrently\b|next week|for now|goes live|going live/i.test(s), 'stale time wording: ' + s.slice(0, 60));
  for (const id of ['ev_alltest', 'ev_rotation', 'ev_marsh']) assert.ok(D.rowById(id).fact.startsWith('The developers said in their December 11 post that'), id + ': dated to the post');
  for (const id of ['ev_ffa', 'ev_inferno', 'ev_deadeye']) assert.ok(D.rowById(id).fact.includes('would go live') && D.rowById(id).fact.includes('No date was given.'), id);
  // Brief 558: where a change may have happened, the text ends with what we saw on December 16.
  for (const s of [D.rowById('ev_rotation').fact, D.QA[9].a, D.PLANS[1].text]) assert.ok(s.endsWith(OURS[0]), s.slice(0, 60));
  for (const s of [D.rowById('ev_ffa').fact, D.QA[8].a, D.PLANS[2].text]) assert.ok(s.endsWith(OURS[1]), s.slice(0, 60));
  assert.ok(D.PLANS[0].text.endsWith('That window has passed, and we have not checked which maps were available during it.'));
  // "Not yet" opens an answer only where a March or beyond-March plan supports it (6v6 and ranked).
  assert.deepEqual(D.QA.filter((x) => /^Not yet/.test(x.a)).map((x) => x.q), ['Is there 6v6 Deathmatch in Marathon?', 'Will Marathon Deathmatch get a ranked mode?']);
  // The rewritten answers rest on the new rows; the new answers open with a short first sentence (the map
  // rotation answer opens with the dated sentence, so it is longer).
  assert.ok(D.QA[7].rows.includes('ev_6v6') && D.QA[8].rows.includes('ev_ffa'));
  for (const x of D.QA.slice(10)) assert.ok(x.a.split('. ')[0].length <= 90, 'short first sentence: ' + x.q);
  assert.ok(D.QA[9].a.startsWith('The developers said in their December 11 post that each map was in rotation for 90 minutes, shortening to 45 minutes starting the week of December 14.'));
  // Every plan carries a "when" label; the post-based ones say plainly when no date was given.
  for (const p of D.PLANS) assert.ok(p.when && p.when.length > 0);
  for (const p of D.PLANS.filter((x) => /Symbiosis|week/i.test(x.when))) assert.ok(/no (exact day|date) given/.test(p.when), p.when);
  assert.ok(D.UNKNOWNS.includes('The name of Map 5.'));
  assert.ok(D.UNKNOWNS.includes('Exact dates for Free-for-All, Inferno and Deadeye, and the exact day the 45-minute map rotation began.'));
  assert.ok(D.UNKNOWNS.filter((u) => /rotation/.test(u)).every((u) => /began/.test(u) && !/how long|length/i.test(u)), 'the rotation length is not listed as unknown (Brief 590)');
  assert.ok(!D.UNKNOWNS.some((u) => /live yet/.test(u)), 'answered as of December 16 (Brief 558)');
  assert.ok(D.CHANGE_LOG[3].text.includes('wording is dated to the post'));
  const { html } = await page();
  const src = html.split('data-source="evolved"')[1].split('</div>')[0];
  assert.ok(src.includes('<a href="' + D.EVOLVED_URL + '" target="_blank" rel="noreferrer"'), 'post linked, rel=noreferrer, new tab');
  assert.equal(html.split(D.EVOLVED_URL).length - 1, 1, 'the post URL once, in the sources block');
  const t = text(html);
  assert.ok(t.includes('SOURCE TYPES: ' + D.planSourceTypes().map((k) => norm(D.SOURCE_TYPES[k]).toUpperCase()).join('; ')), 'timeline header lists its source types');
  assert.deepEqual(D.planSourceTypes(), ['evolved', 'article']);
});

test('Brief 558: our December 16 observations and the three aged lines', async () => {
  const obs = D.HOW_WE_KNOW.filter((r) => r.id.startsWith('obs16_'));
  assert.equal(obs.length, 4);
  for (const r of obs) {
    assert.equal(r.type, 'operator');
    assert.equal(r.date, '2026-12-16');
    assert.deepEqual(D.badgeForType(r.type), D.BADGES.observed, r.id + ': OBSERVED, from the type');
    assert.ok(/^On December 16 we (saw|did not see) /.test(r.fact), r.id + ': what we saw, dated');
    assert.ok(!/because|update|patch|notes|hotfix|bungie|developers/i.test(r.fact), r.id + ': no cause and no patch name');
  }
  assert.deepEqual(D.HOW_WE_KNOW.filter((r) => r.type === 'operator' && r.date !== '2026-12-16').map((r) => r.id), ['obs_3v3', 'obs_25', 'obs_respawn'], 'the older observations keep their dates');
  // Each sentence that points to December 16 rests on an observed row.
  for (const x of [...D.QA, ...D.PLANS]) if (/December 16/.test(x.a || x.text)) assert.ok(x.rows.some((id) => id.startsWith('obs16_')), 'observed row: ' + (x.q || x.when));
  assert.equal(D.QA[3].a, 'Three. Before launch the developers said teams of 3, and we played 3v3 matches. No larger team size was available when we checked on December 16.');
  const { html } = await page();
  const t = text(html);
  assert.ok(!/\bcurrently\b|not confirmed in game whether|is open to all players|available yet|live yet/i.test(t), 'no aged wording left');
  assert.ok(text(html.split('data-source="operator"')[1].split('</div>')[0]).includes('December 8, December 9 and December 16, 2026'));
});

const ARTICLE = 'https://x.com/MarathonDevTeam/status/2129999415633142229';

test('ARTICLE_URL: set to the operator-confirmed article; the null state still renders the title without a link', async () => {
  // Brief 541: the operator confirmed on 2026-12-09 that this link opens the article (not opened by us).
  assert.equal(D.ARTICLE_URL, ARTICLE);
  assert.equal(D.articleRef(null).href, null);
  assert.equal(D.articleRef(ARTICLE).href, ARTICLE);
  const on = (await page()).html;
  const src = on.split('data-source="article"')[1].split('</div>')[0];
  assert.ok(src.includes('<a href="' + ARTICLE + '" target="_blank" rel="noreferrer"'), 'article linked, rel=noreferrer');
  assert.ok(decode(src).includes('Symbiosis - Deathmatch BETA'));
  // Exactly two X URLs (Brief 557 added the December 11 post), both inside the sources block.
  assert.equal(on.split('x.com').length - 1, 2, 'two x.com occurrences');
  assert.equal(block2(on, 'data-sources=""').split('x.com').length - 1, 2, 'both in the sources block');
  assert.equal(on.split(ARTICLE).length - 1, 1, 'the article URL once');
  assert.ok(src.includes(ARTICLE), 'the one x.com occurrence is the article source link');
  assert.ok(!/twitter\.com/.test(on));
  assert.ok(!/x\.com|twitter\.com/.test(JSON.stringify(ld(on))), 'JSON-LD has no X link');
  // Null state: title only, no link; the only X URL left is the December 11 post.
  const stub = "export * from '" + pathToFileURL(LIB_PATH).href + "';\nexport const ARTICLE_URL = null;\n";
  const off = (await page({ '@/lib/marathon/deathmatch': stub })).html;
  const src2 = off.split('data-source="article"')[1].split('</div>')[0];
  assert.ok(!src2.includes('<a '), 'no link while null');
  assert.ok(decode(src2).includes('Symbiosis - Deathmatch BETA'));
  assert.equal(off.split('x.com').length - 1, 1, 'only the December 11 post link while null');
  assert.ok(!off.includes(ARTICLE) && !/twitter\.com/.test(off));
});

test('raw HTML: the freshness line is one text node, with no React markers inside it', async () => {
  // renderToString (what Next streams) adds <!-- --> between adjacent text pieces; renderToStaticMarkup does not.
  const mod = await loadComponent('app/marathon/modes/deathmatch/page.js');
  const raw = renderToString(React.createElement(mod.default));
  assert.ok(raw.includes('Checked against the sources on 2026-12-09.'), 'exact sentence in the raw HTML');
  assert.ok(!/Checked against the sources on <!-- -->/.test(raw));
  assert.equal(D.CHECKED_LINE, 'Checked against the sources on 2026-12-09. The 3v3, 25-point and 5-second figures are our own in-game observations (Justin) and are labelled that way above.');
});

test('public text says "we" or "Justin", never the word "operator" (Brief 578)', async () => {
  assert.equal(D.SOURCE_TYPES.operator, 'Observed in game by Justin');
  const { html } = await page();
  // Brief 545: a third change-log entry was added on top, so the oldest entry is now the LAST one.
  const oldest = D.CHANGE_LOG[D.CHANGE_LOG.length - 1];
  assert.ok(!/\boperators?\b/i.test(text(html)), 'no "operator" anywhere in the page text');
  assert.equal(D.CHANGE_LOG.length, 7);
  assert.ok(D.CHANGE_LOG[0].text.startsWith('Added Bungie’s Update 1.3.0.1 notes (December 15) as a source'), 'newest first (Brief 590)');
  assert.ok(D.CHANGE_LOG[1].text.startsWith('Reworded the source label for our own observations'), 'then the Brief 578 entry');
  assert.ok(D.CHANGE_LOG[2].text.startsWith('Added what we saw in game on December 16'), 'then the Brief 558 entry');
  assert.ok(D.CHANGE_LOG[3].text.startsWith('Added what the developers said in their December 11 post'), 'then the Brief 557 entry');
  assert.ok(D.CHANGE_LOG[4].text.startsWith('Added Bungie promotional images'), 'then the Brief 545 entry');
  assert.ok(D.CHANGE_LOG[5].text.startsWith('Linked the Marathon Development Team'), 'then the Brief 541 entry');
  assert.ok(oldest.text.startsWith('Page created from the Bungie Update 1.3.0 patch notes'), 'first entry kept');
  assert.ok(oldest.text.includes('(screenshots supplied by Justin) and Justin’s in-game observations.'), 'first entry names Justin (Brief 578)');
});
