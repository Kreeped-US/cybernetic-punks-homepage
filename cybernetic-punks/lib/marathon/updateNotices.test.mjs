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
