// app/api/cron/previewRegrade.test.mjs
// Brief 517: a preview must not rewrite tier notes. Runs the REAL cron route and the REAL patch detector for
// Marathon, with the database, the news feed and the model faked. No DB, no network, no model call.
import { test, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { loadComponent } from '../../../lib/games/jsxHarness.test-helper.mjs';
import { mergeAndDetect, formatForEditorParts } from '../../../lib/gather/patchnotes/engine.js';
import { marathon } from '../../../lib/games/marathon.js';

const HOUR = 3600e3;
const post = (title, at, contents) => ({
  title, date: at, publishedAt: at, contents, url: 'https://example.com/' + at, feedname: 'steam_community_announcements', notes_complete: true, source: 'steam-news',
});
const PREVIEW = post('Marathon Symbiosis Update Preview ', '2026-12-03T16:00:05Z', 'PREVIEW-TEXT Bully damage from 15 to 13.5.');
const REAL = post('Marathon Update 1.2.0 Patch Notes', '2026-12-08T18:00:00Z', 'REAL-TEXT Bully damage is 14. A new event arrives on December 15.');
const HOTFIX = post('Marathon Hotfix 1.1.9.8', '2026-12-03T17:00:00Z', 'HOTFIX-TEXT Fixed a crash.');

let GET;
let W; // the fake world the stubs read

// Every query resolves. Reads come from W.tables, writes are recorded in W.writes.
function client() {
  return { from(table) {
    const q = { op: 'select', eq: {} };
    const result = () => {
      if (q.op !== 'select') { W.writes.push({ table, op: q.op, rows: q.rows }); return { data: null, error: null }; }
      const rows = ((W.tables || {})[table] || []).filter((r) => Object.entries(q.eq).every(([k, v]) => {
        const got = k.startsWith('event_data->>') ? (r.event_data || {})[k.slice(13)] : r[k];
        return got === undefined || got === v;
      }));
      return { data: q.one ? rows[0] || null : rows, count: rows.length, error: null };
    };
    const chain = new Proxy({}, { get(_t, k) {
      if (k === 'then') return (ok, no) => Promise.resolve(result()).then(ok, no);
      if (['insert', 'upsert', 'update', 'delete'].includes(k)) return (rows) => { q.op = k; q.rows = rows; return chain; };
      if (k === 'eq') return (c, v) => { q.eq[c] = v; return chain; };
      if (k === 'single' || k === 'maybeSingle') return () => { q.one = true; return chain; };
      return () => chain;
    } });
    return chain;
  } };
}

before(async () => {
  process.env.CRON_SECRET = 'test-secret';
  process.env.SUPABASE_SERVICE_KEY = 'test';
  console.log = () => {}; console.warn = () => {}; console.error = () => {};
  const real = (p) => 'export * from ' + JSON.stringify(pathToFileURL(path.resolve(p)).href) + ';\n';
  globalThis.__b517 = {
    client, gather: () => W.prompts,
    callEditor: async (name, prompt) => {
      if (name !== 'NEXUS') return { _error: 'not under test' };
      W.prompt = prompt;
      return { headline: 'Fixture headline', body: 'Fixture body text.', tags: [], meta_update: [{ type: 'weapon', name: 'Bully SMG', note: W.note }] };
    },
  };
  const noop = (...names) => names.map((n) => 'export const ' + n + ' = async () => ({});\n').join('');
  GET = (await loadComponent('app/api/cron/route.js', { stubs: {
    '@supabase/supabase-js': 'export const createClient = () => globalThis.__b517.client();\n',
    '@/lib/gather/index': 'export const gatherAll = async () => globalThis.__b517.gather();\n',
    '@/lib/editorCore': "export const callEditor = (...a) => globalThis.__b517.callEditor(...a);\nexport const buildMirandaPrompt = () => 'm';\nexport const getStoreRegistry = async () => ({});\n",
    '@/lib/games': real('lib/games/index.js'),
    '@/lib/discord': noop('notifyIntelFeed', 'notifyMetaUpdate', 'notifyPatchNotes', 'notifyRankedIntel'),
    '@/lib/alertEmail': noop('sendCronFailureAlert'),
    '@/lib/opsNotify': noop('sendOpsAlert'),
    '@/lib/opsDigest': noop('emitDraftsDigest'),
    '@/lib/gsc/dailyPull': noop('runDailyGscPull', 'runQueryGscPull'),
    '@/lib/gather/historicalContext': "export const precomputeHistoricalContext = async () => ({});\nexport const fetchHistoricalContext = async () => null;\nexport const formatHistoricalContextBlock = () => '';\n",
    '@/lib/qualityMetrics': noop('precomputeQualityMetrics'),
  } })).GET;
});

// Runs the cron at `at` with these official posts. Returns what happened to the tier notes.
async function run(at, posts, opts) {
  const now = Date.parse(at);
  const o = opts || {};
  const news = mergeAndDetect(posts, marathon.sources.patchNotes.detection, now);
  W = {
    writes: [], prompt: null, note: o.note ?? 'New note',
    prompts: { NEXUS: formatForEditorParts(news, 'NEWS').official || 'no news', _rawData: { bungieNews: news, youtubeVideos: [], twitchClips: [] } },
    tables: {
      meta_tiers: [{ name: 'Bully SMG', type: 'weapon', tier: 'A', note: 'Old note', updated_at: new Date(now - (o.tierAgeHours ?? 1) * HOUR).toISOString() }],
      weapon_stats: [{ name: 'Bully SMG', game_slug: 'marathon' }],
      feed_items: o.covered ? [{ id: 'f1', game_slug: 'marathon', patch_key: o.covered, headline: 'Earlier draft', is_published: false }] : [],
      editor_directives: o.directive ? [{ id: 'd1', editor: 'NEXUS', status: 'pending', instruction: 'Write something' }] : [],
    },
  };
  mock.timers.enable({ apis: ['Date'], now });
  const logs = [], priorLog = console.log;
  console.log = (m) => { logs.push(String(m)); };
  let body;
  try {
    const res = await GET(new Request('http://localhost/api/cron', { headers: { authorization: 'Bearer test-secret' } }));
    body = await res.json();
  } finally { mock.timers.reset(); console.log = priorLog; }
  assert.equal(body.error, undefined, 'the run itself succeeded');
  const tierWrite = W.writes.find((w) => w.table === 'meta_tiers');
  return { nexusRan: W.prompt !== null, prompt: W.prompt || '', notesWritten: !!tierWrite, row: tierWrite && tierWrite.rows[0], log: logs.find((l) => l.includes('upserted meta_tiers')) || '' };
}

test('a preview alone: NEXUS may write an article, the tier notes are not touched', async () => {
  const r = await run('2026-12-03T19:00:00Z', [PREVIEW]);
  assert.equal(r.nexusRan, true);
  assert.equal(r.notesWritten, false);
  assert.ok(!r.prompt.includes('GRADING TODAY') && !r.prompt.includes('adjust tier placements'));
});

test('the 23-hour timer cannot override a preview (the December 3 incident)', async () => {
  assert.equal((await run('2026-12-03T19:00:00Z', [PREVIEW], { tierAgeHours: 23 * 24 })).notesWritten, false);
});

test('a NEXUS assignment the day after a covered preview cannot override it either', async () => {
  const r = await run('2026-12-04T19:00:00Z', [PREVIEW], { tierAgeHours: 24, directive: true, covered: 'steam:3065800:1796313605' });
  assert.equal(r.nexusRan, true);
  assert.equal(r.notesWritten, false);
});

test('December 8: real patch notes after the December 3 preview DO regrade', async () => {
  const r = await run('2026-12-08T19:00:00Z', [REAL, PREVIEW], { tierAgeHours: 120 });
  assert.equal(r.nexusRan, true);
  assert.equal(r.notesWritten, true);
  assert.ok(r.prompt.includes('REAL-TEXT') && !r.prompt.includes('PREVIEW-TEXT'));
});

test('a preview and a real patch in the same run: regrade from the real patch only, in either order', async () => {
  for (const hotfixAt of ['2026-12-03T17:00:00Z', '2026-12-03T15:00:00Z']) {
    const r = await run('2026-12-03T19:00:00Z', [PREVIEW, { ...HOTFIX, date: hotfixAt, publishedAt: hotfixAt }]);
    assert.equal(r.notesWritten, true);
    assert.ok(r.prompt.includes('HOTFIX-TEXT') && !r.prompt.includes('PREVIEW-TEXT'));
  }
});

test('no preview in the feed: a real patch regrades, with its text in the prompt', async () => {
  const r = await run('2026-12-08T19:00:00Z', [REAL]);
  assert.equal(r.notesWritten, true);
  assert.ok(r.prompt.includes('REAL-TEXT') && r.prompt.includes('GRADING TODAY') && r.prompt.includes('adjust tier placements'));
});

test('a regrade stores a real new note, but keeps the stored one over "no change" and logs the count', async () => {
  const changed = await run('2026-12-08T19:00:00Z', [REAL]);
  assert.equal(changed.row.note, 'New note');
  assert.ok(changed.log.endsWith('0 existing notes kept'), changed.log);
  const same = await run('2026-12-08T19:00:00Z', [REAL], { note: 'No change this patch.' });
  assert.equal(same.row.note, 'Old note');
  assert.ok(same.log.endsWith('1 existing notes kept'), same.log);
  assert.deepEqual([same.row.tier, same.row.trend], [changed.row.tier, changed.row.trend], 'tier and trend do not depend on the note');
});
