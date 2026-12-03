// app/api/advisor/route.test.mjs
// Brief 499: the advisor route for signed-in and signed-out callers. Everything it talks to is faked:
// no DB, no network, no model call.
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { loadComponent } from '../../../lib/games/jsxHarness.test-helper.mjs';

let POST;
let W; // the fake world the stubs read
const STANDARD = { shell: 'Thief', build_name: 'Standard Thief' };

// Just enough of supabase-js for the route: the usage table, site_events inserts and the build_pages read.
function fakeClient() {
  return { from(table) {
    const q = { table, filters: {}, op: 'select' };
    const chain = {
      select(_c, o) { if (o && o.head) q.op = 'count'; return chain; },
      insert(row) { q.op = 'insert'; q.row = row; return chain; },
      update(row) { q.op = 'update'; q.row = row; return chain; },
      eq(k, v) { q.filters[k] = v; return chain; }, in() { return chain; }, is() { return chain; },
      single: () => exec(), maybeSingle: () => exec(), then: (a, b) => exec().then(a, b),
    };
    async function exec() {
      if (table === 'site_events') { W.events.push(q.row); return { error: null }; }
      if (table === 'build_pages') return { data: W.standard ? { build_json: W.standard } : null, error: null };
      if (W.tableMissing) return { data: null, count: null, error: { message: 'no table' } };
      if (q.op === 'insert') { W.usage.push({ id: W.usage.length, status: 'reserved', ...q.row }); return { data: { id: W.usage.length - 1 }, error: null }; }
      if (q.op === 'update') { Object.assign(W.usage[q.filters.id], q.row); return { error: null }; }
      return { count: W.usage.filter((r) => r.status !== 'failed' && (!q.filters.visitor_hash || r.visitor_hash === q.filters.visitor_hash)).length, error: null };
    }
    return chain;
  } };
}

before(async () => {
  globalThis.__b499 = {
    session: async () => W.session, client: fakeClient,
    generate: async (o) => { W.calls.push(o); if (o.onMessage) o.onMessage({ model: 'm', usage: { input_tokens: 1, output_tokens: 2 } }); return { build: { shell: o.shell } }; },
  };
  const real = JSON.stringify(pathToFileURL(path.resolve('lib/advisor/anonGenerate.js')).href);
  POST = (await loadComponent('app/api/advisor/route.js', { stubs: {
    '@supabase/supabase-js': 'export const createClient = () => globalThis.__b499.client();\n',
    '@/lib/auth/resolveSession': 'export const resolveSession = () => globalThis.__b499.session();\n',
    '@/lib/rateLimit': 'export const checkRateLimit = () => ({ ok: true });\n',
    '@/lib/entitlements': 'export const checkFeatureAccess = async () => ({ allowed: true });\n',
    '@/lib/advisor/generateBuild': "export const SHELLS = ['Thief'];\nexport const generateBuild = (o) => globalThis.__b499.generate(o);\n",
    '@/lib/advisor/advisorLabel': 'export const withBuildLabel = async (_s, build) => ({ build, label: null });\n',
    '@/lib/advisor/anonGenerate': 'export * from ' + real + ';\n',
  } })).POST;
});
beforeEach(() => {
  W = { session: null, usage: [], events: [], calls: [], standard: STANDARD, tableMissing: false };
  process.env.ADVISOR_ANON_SECRET = 'test-secret';
});

const post = (body) => POST(new Request('http://localhost/api/advisor', {
  method: 'POST', headers: { 'x-forwarded-for': '203.0.113.9' }, body: JSON.stringify(body),
}));
const names = () => W.events.map((e) => e.event_name);

test('signed in: same inputs to the model call, default retries, no anonymous counter or events', async () => {
  W.session = { accountId: 'a1' };
  const res = await post({ shell: 'Thief', playstyle: ' fast\n', anonOk: true });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { build: { shell: 'Thief' }, label: null });
  assert.deepEqual(W.calls, [{ shell: 'Thief', playstyle: 'fast', rankTarget: 'gold', weaponPreference: '', teamSize: 'Solo', priority: 'combat', experienceLevel: 'learning' }]);
  assert.equal(W.usage.length + W.events.length, 0);
});

test('signed out without the opt-in flag: 401 and no model call, so BuildRefiner stays signed-in only', async () => {
  const res = await post({ shell: 'Thief' });
  assert.equal(res.status, 401);
  assert.deepEqual(await res.json(), { error: 'Not authenticated' });
  assert.equal(W.calls.length + W.usage.length, 0);
  assert.ok(!readFileSync(path.resolve('app/marathon/tools/build/[shell]/BuildRefiner.js'), 'utf8').includes('anonOk'));
});

test('signed out: 3 builds, then 429 with the standard build', async () => {
  for (let i = 0; i < 3; i++) {
    const ok = await post({ shell: 'Thief', anonOk: true });
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).anon, true);
  }
  const res = await post({ shell: 'Thief', anonOk: true });
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { anonLimit: 'visitor', build: STANDARD, label: null });
  assert.equal(W.calls.length, 3);
  assert.deepEqual(names(), ['advisor_anon_generate', 'advisor_anon_generate', 'advisor_anon_generate', 'advisor_anon_limit_hit']);
});

test('public events carry no visitor hash, IP or token counts', async () => {
  await post({ shell: 'Thief', anonOk: true });
  assert.deepEqual(Object.keys(W.events[0].event_data).sort(), ['anon', 'duration_ms', 'env', 'model']);
  assert.ok(!JSON.stringify(W.usage).includes('203.0.113.9'), 'no raw IP stored');
});

test('missing secret or missing table: the standard build, never a model call', async () => {
  delete process.env.ADVISOR_ANON_SECRET;
  assert.equal((await (await post({ shell: 'Thief', anonOk: true })).json()).anonLimit, 'unavailable');
  process.env.ADVISOR_ANON_SECRET = 'test-secret';
  W.tableMissing = true;
  const res = await post({ shell: 'Thief', anonOk: true });
  assert.equal(res.status, 429);
  assert.deepEqual((await res.json()).build, STANDARD);
  assert.equal(W.calls.length, 0);
});

test('signed out with an invalid shell: 400, nothing reserved', async () => {
  assert.equal((await post({ shell: 'Nope', anonOk: true })).status, 400);
  assert.equal(W.usage.length, 0);
});
