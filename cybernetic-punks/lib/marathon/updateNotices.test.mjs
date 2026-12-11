// lib/marathon/updateNotices.test.mjs
// Brief 548: dated "Update 1.3.0" notices on 13 pages. The config is well formed, every number in an item rests on
// its notes quote, no forbidden words, each notice renders with its label, lead, source link and footer, a page
// with no notice renders nothing, and each wiring point sits above the page's main content.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { loadComponent, render } from '../games/jsxHarness.test-helper.mjs';
import * as N from './updateNotices.js';
import UpdateNotice from '../../components/marathon/UpdateNotice.js';
import { createRequire } from 'node:module';

const REACT_URL = pathToFileURL(createRequire(import.meta.url).resolve('react')).href;

const LIB_PATH = fileURLToPath(new URL('./updateNotices.js', import.meta.url));
const src = (rel) => readFileSync(new URL('../../' + rel, import.meta.url), 'utf8');
const decode = (h) => h.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const text = (h) => decode(h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');

const ARTICLE_KEYS = {
  '83aadc6a-2f21-4e28-b7d3-9d742ac34872': 'Signal Jammer purchase guide',
  '3cb11ddd-5f8a-4d1c-8c9b-0e8b3e3f5842': 'Assassin meta',
  'efc00fd2-2f5e-4e4b-b5e8-60626ec4a219': 'Misriah 2442 Season 2 build',
  '5a621cf2-0e5c-4ae1-b412-a8dff3ba27b1': 'Season 2 weapon mod priority',
  'ea3d4c7f-3c63-48b4-a6e6-7fd2579cd785': 'Season 2 weapon mods essential',
  'a3a40f68-5eea-45d9-ba3a-93e5f95f5b42': 'Sentinel high-rank build',
  '7e9d45c7-3645-4720-9fe2-f585abc0a530': 'Sentinel Castle Doctrine shotgun build',
  '253c3e04-c33d-4a5a-9d0c-b534e47c5201': 'Cryo Archive endgame guide',
  'e9d294e7-38ba-49d1-993f-0ef4594f05f9': 'Cryo Archive raid guide',
};
const PAGE_KEYS = ['/marathon/mods/chip', '/marathon/weapons/demolition-hmg', '/marathon/uniques/fist-of-phobos', '/marathon/pve'];
const ALL_KEYS = [...Object.keys(ARTICLE_KEYS), ...PAGE_KEYS];
// Digit sequences in a string, with the patch name 1.3.0 removed (it names the source, not a value).
const numbers = (s) => (s.replace(/1\.3\.0/g, ' ').match(/\d+/g) || []);

test('config: exactly the 13 keys, patch 1.3.0, since 2026-12-09, active, 1 to 3 well-formed items each', () => {
  assert.deepEqual(N.UPDATE_NOTICES.map((n) => n.key).sort(), [...ALL_KEYS].sort());
  for (const n of N.UPDATE_NOTICES) {
    assert.equal(n.patch, '1.3.0', n.key);
    assert.equal(n.since, '2026-12-09', n.key);
    assert.equal(n.active, true, n.key);
    assert.ok(n.items.length >= 1 && n.items.length <= 3, n.key + ': 1 to 3 items');
    for (const it of n.items) {
      assert.ok(typeof it.text === 'string' && it.text.length > 0);
      assert.ok(Array.isArray(it.noteLines) && it.noteLines.length > 0, n.key + ': noteLines');
      for (const l of it.noteLines) assert.ok(Number.isInteger(l) && l >= 1 && l <= 446, n.key + ': line ' + l);
      assert.ok(typeof it.noteQuote === 'string' && it.noteQuote.trim().length > 0, n.key + ': noteQuote');
    }
  }
  for (const k of Object.keys(ARTICLE_KEYS)) assert.match(k, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  // The four page keys resolve to existing routes.
  assert.ok(existsSync(new URL('../../app/marathon/mods/[slot]/page.js', import.meta.url)));
  assert.ok(existsSync(new URL('../../app/marathon/weapons/[slug]/page.js', import.meta.url)));
  assert.ok(existsSync(new URL('../../app/marathon/uniques/[slug]/page.js', import.meta.url)));
  assert.ok(existsSync(new URL('../../app/marathon/pve/page.js', import.meta.url)));
});

test('items: every number in the text appears in its noteQuote; no forbidden words; one sentence; our-words form', () => {
  for (const n of N.UPDATE_NOTICES) {
    for (const it of n.items) {
      const q = numbers(it.noteQuote);
      for (const d of numbers(it.text)) assert.ok(q.includes(d), n.key + ': number ' + d + ' not in noteQuote: ' + it.text);
      assert.ok(!/verified|corrected|instantly|in seconds/i.test(it.text), n.key + ': forbidden word in ' + it.text);
      assert.ok(/^(The 1\.3\.0 notes|Bungie's 1\.3\.0 notes)/.test(it.text), n.key + ': starts with the notes attribution');
      assert.ok(it.text.endsWith('.') && !/\.\s+[A-Z]/.test(it.text.replace(/\d\.\d/g, '')), n.key + ': one sentence: ' + it.text);
      assert.ok(!/\b(wrong|outdated|incorrect|error)\b/i.test(it.text), n.key + ': no claim that the page is wrong');
    }
  }
});

// The notes file lives on the operator Desktop and is never copied into the repo. When it is present (and is the
// right file), every noteQuote fragment must be a substring of one of its noteLines.
const NOTES = 'C:/Users/justi/Desktop/marathon-update-1-3-0-notes.txt';
const NOTES_SHA = '7f269be1046b83b874075f81baa9160b17cdafdd38e9855ddcff5cd7c6b34cc2';
test('noteQuote fragments are exact words from the cited notes lines (when the notes file is present)', (t) => {
  if (!existsSync(NOTES)) { t.skip('notes file not present on this machine'); return; }
  const buf = readFileSync(NOTES);
  assert.equal(createHash('sha256').update(buf).digest('hex'), NOTES_SHA);
  const lines = buf.toString('utf8').split(/\r?\n/);
  assert.equal(lines.length, 446);
  for (const n of N.UPDATE_NOTICES) {
    for (const it of n.items) {
      for (const frag of it.noteQuote.split(' | ')) {
        assert.ok(it.noteLines.some((l) => lines[l - 1].includes(frag)), n.key + ': "' + frag + '" not found in lines ' + it.noteLines.join(','));
      }
    }
  }
});

async function notice(key, stub) {
  if (!stub) return render(UpdateNotice, { noticeKey: key });
  const react = "import R from '" + REACT_URL + "';\nexport const createElement = R.createElement;\n";
  const mod = await loadComponent('components/marathon/UpdateNotice.js', { stubs: { react: react, '@/lib/marathon/updateNotices': stub } });
  return render(mod.default, { noticeKey: key });
}

test('render: each of the 13 keys shows label, lead, items, source link and footer', async () => {
  for (const key of ALL_KEYS) {
    const html = await notice(key);
    const t = text(html);
    const n = N.findUpdateNotice(key);
    assert.ok(html.includes('data-update-notice="1.3.0"') && html.includes('role="note"'), key);
    assert.ok(t.includes('UPDATE NOTE, DECEMBER 9, 2026'), key + ': label');
    assert.ok(t.includes("This page was written before Marathon Update 1.3.0 (December 8). Bungie's patch notes changed some of the details below:"), key + ': lead');
    for (const it of n.items) assert.ok(t.includes(it.text), key + ': item');
    assert.equal((html.match(/<li/g) || []).length, n.items.length);
    assert.ok(html.includes('href="https://www.bungie.net/News/Article/marathon_update_1_3_0"') && t.includes('Source: Bungie Update 1.3.0 patch notes'), key + ': source link');
    assert.ok(t.includes('The original text below has not been changed.'), key + ': footer');
    for (const it of n.items) assert.ok(!html.includes(it.noteQuote.split(' | ')[0]) || it.text.includes(it.noteQuote.split(' | ')[0]), key + ': noteQuote not rendered');
  }
});

test('render: no notice for an unlisted key, or when the notice is inactive', async () => {
  assert.equal(await notice('/marathon/nightfall'), '');
  assert.equal(await notice(undefined), '');
  assert.equal(N.findUpdateNotice('/marathon/nightfall'), null);
  const stub = "import * as R from '" + pathToFileURL(LIB_PATH).href + "';\nexport * from '" + pathToFileURL(LIB_PATH).href + "';\n" +
    "export const UPDATE_NOTICES = R.UPDATE_NOTICES.map((n) => Object.assign({}, n, { active: false }));\n" +
    "export function findUpdateNotice(key) { const n = UPDATE_NOTICES.find((x) => x.key === key); return n && n.active ? n : null; }\n";
  assert.equal(await notice('/marathon/pve', stub), '');
});

test('wiring: each page renders the notice above its main content', async () => {
  // /marathon/pve: a real render; the notice sits after the hero and before "What we know".
  const pve = render((await loadComponent('app/marathon/pve/page.js')).default);
  const at = pve.indexOf('data-update-notice');
  assert.ok(at > pve.indexOf('<h1') && at < pve.indexOf('What we know'), 'pve: notice above the main content');
  // /marathon/nightfall (not in the list): no notice.
  const nf = render((await loadComponent('app/marathon/nightfall/page.js')).default);
  assert.ok(!nf.includes('data-update-notice'), 'nightfall renders no notice');
  // DB-driven pages, by source order (they read tables at render time, so they are not rendered here).
  const intel = src('app/marathon/intel/[slug]/page.js');
  const art = intel.indexOf('<article style={{ paddingTop: 32, minWidth: 0 }}>');
  assert.ok(art > 0 && intel.indexOf('<UpdateNotice noticeKey={item.id}') > art && intel.indexOf('<UpdateNotice noticeKey={item.id}') < intel.indexOf('<BodyRenderer'), 'intel: first in the article, above the body');
  const wc = src('app/marathon/weapons/[slug]/WeaponDetailClient.js');
  assert.ok(wc.indexOf('{updateNotice ?') > 0 && wc.indexOf('{updateNotice ?') < wc.indexOf('COMBAT STATS'), 'weapons: above Combat Stats');
  assert.ok(src('app/marathon/weapons/[slug]/page.js').includes("updateNotice={findUpdateNotice('/marathon/weapons/' + slug) ? <UpdateNotice noticeKey={'/marathon/weapons/' + slug} /> : null}"));
  const uq = src('app/marathon/uniques/[slug]/page.js');
  assert.ok(uq.indexOf("<UpdateNotice noticeKey={'/marathon/uniques/' + slug} />") > 0 && uq.indexOf("<UpdateNotice noticeKey={'/marathon/uniques/' + slug} />") < uq.indexOf('{/* ACQUISITION */}') && uq.indexOf('{/* ACQUISITION */}') < uq.indexOf('BASE WEAPON STATS'), 'uniques: above acquisition and stats');
  const md = src('app/marathon/mods/[slot]/page.js');
  assert.ok(md.indexOf("<UpdateNotice noticeKey={'/marathon/mods/' + String(slug).toLowerCase()} />") > 0 && md.indexOf("<UpdateNotice noticeKey={'/marathon/mods/' + String(slug).toLowerCase()} />") < md.indexOf('{/* Header */}'), 'mods: above the header');
});

test('JSON-LD and dates untouched by the wiring', () => {
  for (const rel of ['app/marathon/intel/[slug]/page.js', 'app/marathon/weapons/[slug]/page.js', 'app/marathon/uniques/[slug]/page.js', 'app/marathon/mods/[slot]/page.js', 'app/marathon/pve/page.js']) {
    const s = src(rel);
    const lines = s.split(/\r?\n/).filter((l) => /UpdateNotice|findUpdateNotice|Brief 548/.test(l));
    for (const l of lines) assert.ok(!/dateModified|lastmod|LAST_UPDATED|CONTENT_CHANGED|ld\+json/.test(l), rel + ': ' + l.trim());
  }
});

// Brief 554: the operator ran the 130c weapon_stats SQL (Brief 553 checked the rows). The Stryder M1T, Magnum MC and
// Demolition HMG items now say our weapon page lists the 1.3.0 value; every other item is the Brief 548 item, byte
// for byte (sha256 of JSON.stringify(item), taken from HEAD dfed63b7 before the change).
const WEAPON_ITEM_TEXT = {
  stryder: 'The 1.3.0 notes say the Stryder M1T base damage was increased from 31 to 32; our Stryder M1T weapon page now lists damage 32.',
  magnum: "Bungie's 1.3.0 notes list the Magnum MC rate of fire decreased from 140rpm to 110rpm and its damage increased from 39 to 43; our Magnum MC weapon page now lists damage 43 and rate of fire 110rpm.",
  demolition: 'The 1.3.0 notes say the Demolition HMG base damage was decreased from 30.5 to 27; our Demolition HMG weapon page now lists damage 27.',
};
const UPDATED_WEAPON_ITEMS = [
  ['5a621cf2-0e5c-4ae1-b412-a8dff3ba27b1', 0, 'stryder'],
  ['/marathon/uniques/fist-of-phobos', 0, 'stryder'],
  ['a3a40f68-5eea-45d9-ba3a-93e5f95f5b42', 0, 'magnum'],
  ['7e9d45c7-3645-4720-9fe2-f585abc0a530', 0, 'magnum'],
  ['/marathon/weapons/demolition-hmg', 0, 'demolition'],
];
const UNCHANGED_ITEMS = [
  ['83aadc6a-2f21-4e28-b7d3-9d742ac34872', 0, '93fa9398fba2b63c69815cfd6dba99949b03b762a8acc7e5f1b920af15827a8a'],
  ['3cb11ddd-5f8a-4d1c-8c9b-0e8b3e3f5842', 0, 'ceb8714437a33030261bff0bba67717d2f0b4b5973e09534890ee1d13b5e7158'],
  ['efc00fd2-2f5e-4e4b-b5e8-60626ec4a219', 0, '014ce6df3584451a2bf5c50aec3cf6bcfa7a1fda95ae74db26fed165a3e8314b'],
  ['ea3d4c7f-3c63-48b4-a6e6-7fd2579cd785', 0, '2de994a78fdbe1821731beb537da9b0342d2907b7a22d1c653b157c030512785'],
  ['a3a40f68-5eea-45d9-ba3a-93e5f95f5b42', 1, 'f2fbbef7498a1abd821c5d32202d5e47548fcbb77f9f5148c4479ecce72cd000'],
  ['a3a40f68-5eea-45d9-ba3a-93e5f95f5b42', 2, '5bf5739ae5c64f7b3806097bb616ff5dc26623bfed33c294d680c53995376211'],
  ['253c3e04-c33d-4a5a-9d0c-b534e47c5201', 0, 'fa152e1089fdae0de8f081afc12879bb0985fbe2e6e365b724c12f6087902d87'],
  ['253c3e04-c33d-4a5a-9d0c-b534e47c5201', 1, '8333f87d842242f2c5baba9a68926c2f2055fbe241c02761c0496286c49c574c'],
  ['e9d294e7-38ba-49d1-993f-0ef4594f05f9', 0, '5bf5739ae5c64f7b3806097bb616ff5dc26623bfed33c294d680c53995376211'],
  ['/marathon/mods/chip', 0, '869232fe6826778afd4675be9d886e56cbd446f785cdedd2ac7ea48b9372c3a5'],
  ['/marathon/mods/chip', 1, '53a02279ed14b9b0cfd1a811bdbe16bc9aa250b35837c73ca834634981dcf3ec'],
  ['/marathon/pve', 0, '3d1cad031bb229897c5f50cdcee93bf5a542472b67c1fe180ecc400e09a55616'],
  ['/marathon/pve', 1, 'b4bbedb80b25319f8cfc5fdce3b1c082ed846aaf31852b10dbf2cbeaf2a6e0ae'],
  ['/marathon/pve', 2, '2c892339d0abe9d2c10b3700d5ea6d0c25c06706e04ed6d855d015ce481250bb'],
];
const itemAt = (key, i) => N.UPDATE_NOTICES.find((n) => n.key === key).items[i];

test('Brief 554: the three updated weapons no longer say our table is not updated, and name the 1.3.0 value', () => {
  for (const [key, i, w] of UPDATED_WEAPON_ITEMS) {
    const it = itemAt(key, i);
    assert.equal(it.text, WEAPON_ITEM_TEXT[w], key);
    assert.ok(!/not been updated|not yet updated|not updated|still shows|our table/i.test(it.text), key + ': stale claim in ' + it.text);
    assert.ok(/our [A-Za-z0-9 ]+ weapon page now lists/.test(it.text), key);
  }
  for (const n of N.UPDATE_NOTICES) for (const it of n.items) {
    if (/Stryder|Magnum|Demolition/.test(it.text)) assert.ok(!/not been updated|not yet updated|our table/i.test(it.text), n.key + ': ' + it.text);
  }
  assert.ok(!/TABLE_NOT_UPDATED|our table has not been updated/.test(readFileSync(LIB_PATH, 'utf8')));
  // The footer that says the text below was not changed stays on every notice.
  assert.equal(N.NOTICE_FOOTER, 'The original text below has not been changed.');
});

test('Brief 554: every other notice item is unchanged from HEAD byte for byte', () => {
  let total = 0;
  for (const n of N.UPDATE_NOTICES) total += n.items.length;
  assert.equal(total, UPDATED_WEAPON_ITEMS.length + UNCHANGED_ITEMS.length);
  for (const [key, i, sha] of UNCHANGED_ITEMS) {
    assert.equal(createHash('sha256').update(JSON.stringify(itemAt(key, i))).digest('hex'), sha, key + ' #' + i);
  }
});
