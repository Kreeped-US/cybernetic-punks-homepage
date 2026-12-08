// lib/marathon/dataNotice.test.mjs
// Brief 529: one 1.3.0 data notice, from one source of truth, on every surface that shows a Marathon build:
// the advisor (above the generator, the generated-result view, the standard-build fallback), /marathon/builds,
// /marathon/tools/build/[shell] and its weapon variants. With active false it renders on none of them.
// Rendered with react-dom/server through the JSX harness; the Supabase clients are in-memory stubs, so there
// is no DB read, no network and no model call.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { loadComponent, render } from '../games/jsxHarness.test-helper.mjs';
import { MARATHON_DATA_NOTICE } from './dataNotice.js';
import MarathonDataNotice from '../../components/marathon/MarathonDataNotice.js';

const EXPECTED_TEXT = "Heads up: Marathon Update 1.3.0 (December 8) changed many weapon, shell, core and chip values. Our stat tables are still being updated from Bungie's patch notes, so builds here may use pre-update numbers, and chip rarities may be out of date because Bungie now uses one rarity per chip.";
const MARKER = 'data-marathon-data-notice="1.3.0"';
const count = (html) => html.split(MARKER).length - 1;

const reactUrl = pathToFileURL(createRequire(import.meta.url).resolve('react')).href;
// In-memory Supabase: every query chain resolves to globalThis.__b529Data[table] (default []).
const DB_STUB = "function q(table) { const p = new Proxy(function () {}, { get(t, k) { if (k === 'then') { const d = (globalThis.__b529Data || {})[table]; return (res) => res({ data: d === undefined ? [] : d, error: null, count: 0 }); } return () => p; }, apply() { return p; } }); return p; }\n";
const BUILD = {
  build_name: 'Fixture Build', loadout_grade: 'A', shell: 'Thief', playstyle_summary: 'Fixture summary.',
  primary_weapon: { name: 'Fixture AR', reason: 'r' }, secondary_weapon: { name: 'Fixture SMG', reason: 'r' },
  mods: [{ slot: 'Optic', name: 'Fixture Mod', reason: 'r' }], cores: [{ name: 'Fixture Core', ability_type: 'Prime', reason: 'r' }],
  implants: [{ slot: 'Head', name: 'Fixture Implant', stat_change: 'x', reason: 'r' }],
  cradle: { summary: 'c', tracks: [] }, strengths: ['s'], weaknesses: ['w'], dexter_analysis: 'a',
};
const SHELLS = [{ name: 'Thief', color: '#ff8800', role: 'Fixture', desc: 'd', symbol: 'T', primeName: 'p', tacticalName: 't' }];

let AdvisorClient, Fallback, BuildsPage, ShellBuildPage, WeaponBuildPage;
const savedUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

before(async () => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://stub.invalid';
  globalThis.__b529Data = { build_pages: { slug: 'thief', shell: 'thief', build_json: BUILD, is_indexable: true, weapon_slug: 'fixture-ar' } };
  AdvisorClient = (await loadComponent('app/marathon/advisor/AdvisorClient.js', { stubs: {
    react: "import R from '" + reactUrl + "';\nexport const useState = R.useState;\nexport const useRef = R.useRef;\nexport const useEffect = R.useEffect;\n",
    '@/lib/useIsMobile': 'export function useIsMobile() { return false; }\n',
    '@/lib/useTrack': 'export function track() {}\n',
    './StandardBuildFallback': 'export default function StandardBuildFallback() { return null; }\n',
    '@/lib/monetization': 'export function isMonetizationEnabled() { return false; }\n',
    '@supabase/supabase-js': 'export function createClient() { return {}; }\n',
    '@/components/marathon/BuildLabelNote': 'export default function BuildLabelNote() { return null; }\n',
  } })).default;
  Fallback = (await loadComponent('app/marathon/advisor/StandardBuildFallback.js', { stubs: {
    '@/components/marathon/BuildLabelNote': 'export default function N() { return null; }\n',
    '@/app/marathon/tools/build/[shell]/BuildView': "export default function V({ build }) { return 'VIEW ' + build.build_name; }\n",
  } })).default;
  BuildsPage = (await loadComponent('app/marathon/builds/page.js', { stubs: {
    '@/lib/supabase': DB_STUB + 'export const supabase = { from: q };\n',
    '@/lib/liveStats': 'export async function getLiveStats() { return {}; }\n',
    '@/components/Sep': 'export function Sep() { return null; }\n',
  } })).default;
  const toolStubs = {
    '@supabase/supabase-js': DB_STUB + 'export function createClient() { return { from: q }; }\n',
    'next/navigation': "export function notFound() { throw new Error('notFound'); }\n",
    '@/lib/marathon/buildLabel': 'export async function loadBuildLabel() { return null; }\n',
    '@/lib/build/safeStaticParams': 'export function safeStaticParams(fn) { return fn; }\n',
    '@/lib/advisor/regenerateCanonical': "export function weaponNameForSlug() { return 'Fixture AR'; }\n",
  };
  ShellBuildPage = (await loadComponent('app/marathon/tools/build/[shell]/page.js', { stubs: Object.assign({}, toolStubs, {
    './BuildRefiner': "export default function R({ canonicalBuild }) { return 'REFINER ' + canonicalBuild.build_name; }\n",
  }) })).default;
  WeaponBuildPage = (await loadComponent('app/marathon/tools/build/[shell]/[weapon]/page.js', { stubs: Object.assign({}, toolStubs, {
    '../BuildRefiner': "export default function R({ canonicalBuild }) { return 'REFINER ' + canonicalBuild.build_name; }\n",
  }) })).default;
});

after(() => {
  MARATHON_DATA_NOTICE.active = true;
  if (savedUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = savedUrl;
});

// Each surface, rendered once. Server pages are async: await the element, then render it.
async function surfaces() {
  const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server');
  const server = async (Page, params) => renderToStaticMarkup(await Page({ params: Promise.resolve(params) }));
  return {
    'advisor input (above the generator)': render(AdvisorClient, { shells: SHELLS }),
    'advisor generated result': render(AdvisorClient, { shells: SHELLS, initialBuild: BUILD }),
    'advisor standard-build fallback': render(Fallback, { shell: 'Thief', limit: 'visitor', build: BUILD, label: {} }),
    '/marathon/builds': renderToStaticMarkup(await BuildsPage()),
    '/marathon/tools/build/[shell]': await server(ShellBuildPage, { shell: 'thief' }),
    '/marathon/tools/build/[shell]/[weapon]': await server(WeaponBuildPage, { shell: 'thief', weapon: 'fixture-ar' }),
  };
}

test('the notice text is the approved wording, ASCII, with no time claim and no finish date', () => {
  assert.equal(MARATHON_DATA_NOTICE.text, EXPECTED_TEXT);
  assert.equal(MARATHON_DATA_NOTICE.patch, '1.3.0');
  assert.equal(MARATHON_DATA_NOTICE.since, '2026-12-08');
  assert.ok(/^[\x20-\x7e]+$/.test(MARATHON_DATA_NOTICE.text), 'ASCII only');
  assert.ok(!/in\s+seconds|instantly/i.test(MARATHON_DATA_NOTICE.text));
  assert.ok(!/\b(will be|by (the )?(end|next)|within|soon|shortly)\b/i.test(MARATHON_DATA_NOTICE.text), 'no claim about when the update finishes');
});

test('the source file starts with the removal condition', () => {
  const first = readFileSync(new URL('./dataNotice.js', import.meta.url), 'utf8').split('\n')[0];
  assert.ok(/remove when the Marathon stat tables are refreshed for 1\.3\.0/i.test(first));
});

test('the shared component renders the text as visible text, not markup', () => {
  MARATHON_DATA_NOTICE.active = true;
  const html = render(MarathonDataNotice, {});
  assert.ok(html.includes(MARKER));
  assert.ok(html.includes('role="note"'));
  assert.ok(html.replace(/&#x27;/g, "'").includes(EXPECTED_TEXT));
  assert.ok(!/application\/ld\+json|itemtype|itemscope/.test(html), 'no structured data');
});

test('active: the notice renders exactly once on every build surface', async () => {
  MARATHON_DATA_NOTICE.active = true;
  const s = await surfaces();
  for (const [name, html] of Object.entries(s)) {
    assert.equal(count(html), 1, name + ': notice count');
    assert.ok(html.replace(/&#x27;/g, "'").includes(EXPECTED_TEXT), name + ': text');
  }
  assert.ok(s['advisor generated result'].includes('Fixture Build'), 'the result view rendered the build');
  assert.ok(s['/marathon/tools/build/[shell]'].includes('REFINER Fixture Build'), 'the shell page rendered the build');
});

test('inactive: the notice renders on none of them', async () => {
  MARATHON_DATA_NOTICE.active = false;
  try {
    assert.equal(render(MarathonDataNotice, {}), '');
    const s = await surfaces();
    for (const [name, html] of Object.entries(s)) {
      assert.equal(count(html), 0, name);
      assert.ok(!html.includes('Marathon Update 1.3.0 (December 8)'), name + ': text gone');
    }
  } finally { MARATHON_DATA_NOTICE.active = true; }
});

test('the fallback shows the notice only with a build; the advisor input does not repeat it under a fallback', () => {
  MARATHON_DATA_NOTICE.active = true;
  assert.equal(count(render(Fallback, { shell: 'Thief', limit: 'visitor', build: null })), 0);
  const src = readFileSync(new URL('../../app/marathon/advisor/AdvisorClient.js', import.meta.url), 'utf8');
  assert.ok(src.includes('{!fallbackShell && <MarathonDataNotice'), 'input-phase notice is hidden while the fallback carries its own');
});

test('pages that are not about builds do not carry the notice', () => {
  for (const f of ['app/marathon/meta/page.js', 'app/marathon/shells/page.js', 'app/marathon/weapons/page.js', 'app/marathon/page.js', 'app/marathon/pve/page.js']) {
    assert.ok(!readFileSync(new URL('../../' + f, import.meta.url), 'utf8').includes('MarathonDataNotice'), f);
  }
});
