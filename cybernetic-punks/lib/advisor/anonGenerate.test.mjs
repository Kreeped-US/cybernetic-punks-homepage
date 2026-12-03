// lib/advisor/anonGenerate.test.mjs
// Brief 499: the signed-out generate limits, with an in-memory counter. No DB, no network, no model call.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAnonGenerate, visitorHash, utcDay, ANON_VISITOR_DAILY, ANON_GLOBAL_DAILY } from './anonGenerate.js';

const DAY = '2026-12-08';
const MSG = { model: 'm', usage: { input_tokens: 10, output_tokens: 20 } };

function memoryStore(overrides) {
  const rows = [];
  const live = (f) => rows.filter((r) => r.status !== 'failed' && f(r)).length;
  return Object.assign({
    rows,
    async reserve({ day, hash, env }) { rows.push({ id: rows.length + 1, day, hash, env, status: 'reserved' }); return rows.length; },
    async countVisitor(day, hash) { return live((r) => r.day === day && r.hash === hash); },
    async countAll(day) { return live((r) => r.day === day); },
    async finish(id, fields) { Object.assign(rows[id - 1], fields); },
  }, overrides);
}
function run(store, o) {
  const calls = [];
  const p = runAnonGenerate(Object.assign({
    store, hash: 'h1', day: DAY, env: 'test', burstOk: () => true, log: () => {},
    generate: async (opts) => { calls.push(opts); opts.onMessage(MSG); return { build: { shell: 'Thief' } }; },
  }, o));
  return p.then((out) => ({ out, calls }), (err) => ({ err, calls }));
}

test('the limits are 3 per visitor and 40 overall', () => {
  assert.equal(ANON_VISITOR_DAILY, 3);
  assert.equal(ANON_GLOBAL_DAILY, 40);
});

test('visitor limit: 3 builds, then blocked with no model call; another visitor is unaffected', async () => {
  const s = memoryStore();
  for (let i = 0; i < 3; i++) assert.equal((await run(s)).out.build.shell, 'Thief');
  const fourth = await run(s);
  assert.deepEqual(fourth.out, { limit: 'visitor' });
  assert.equal(fourth.calls.length, 0);
  assert.ok((await run(s, { hash: 'h2' })).out.build);
});

test('global cap: 40 builds across visitors, then blocked with no model call', async () => {
  const s = memoryStore();
  for (let i = 0; i < 40; i++) assert.ok((await run(s, { hash: 'v' + i })).out.build);
  const next = await run(s, { hash: 'v40' });
  assert.deepEqual(next.out, { limit: 'global' });
  assert.equal(next.calls.length, 0);
});

test('a blocked attempt does not count', async () => {
  const s = memoryStore();
  for (let i = 0; i < 8; i++) await run(s);
  assert.equal(await s.countVisitor(DAY, 'h1'), 3);
  assert.equal(await s.countAll(DAY), 3);
});

test('parallel requests from one visitor never exceed 3 model calls', async () => {
  const s = memoryStore();
  const all = await Promise.all(Array.from({ length: 10 }, () => run(s)));
  assert.ok(all.reduce((n, r) => n + r.calls.length, 0) <= 3);
});

test('fail closed: no hash, or any counter error or missing count, means no model call', async () => {
  const boom = async () => { throw new Error('db down'); };
  const cases = [
    [memoryStore(), { hash: null }], [memoryStore({ reserve: boom })], [memoryStore({ countVisitor: boom })], [memoryStore({ countAll: boom })],
    [memoryStore({ countVisitor: async () => null })], [memoryStore({ countAll: async () => null })], [memoryStore({ countVisitor: boom, finish: boom })],
  ];
  for (const [s, o] of cases) {
    const r = await run(s, o);
    assert.deepEqual(r.out, { limit: 'unavailable' });
    assert.equal(r.calls.length, 0);
  }
});

test('burst guard blocks before the counter is touched', async () => {
  const s = memoryStore();
  assert.deepEqual((await run(s, { burstOk: () => false })).out, { limit: 'burst' });
  assert.equal(s.rows.length, 0);
});

test('a failed model call does not count; retries are off', async () => {
  const s = memoryStore();
  const r = await run(s, { generate: async (o) => { assert.equal(o.maxRetries, 0); throw new Error('overloaded'); } });
  assert.equal(r.err.message, 'overloaded');
  assert.equal(s.rows[0].status, 'failed');
  assert.equal(await s.countAll(DAY), 0);
});

test('an answered but unusable model call was billed, so it counts and its tokens are kept', async () => {
  const s = memoryStore();
  const r = await run(s, { generate: async (o) => { o.onMessage(MSG); throw new Error('unparseable'); } });
  assert.equal(r.err.message, 'unparseable');
  assert.equal(s.rows[0].status, 'done');
  assert.equal(s.rows[0].output_tokens, 20);
  assert.equal(await s.countVisitor(DAY, 'h1'), 1);
});

test('a finished build records model, tokens and duration', async () => {
  const s = memoryStore();
  await run(s);
  const { status, model, input_tokens, output_tokens, duration_ms } = s.rows[0];
  assert.deepEqual([status, model, input_tokens, output_tokens], ['done', 'm', 10, 20]);
  assert.ok(Number.isInteger(duration_ms));
});

test('visitor hash: keyed, changes with the day, never contains the IP, null without secret or IP', () => {
  const a = visitorHash({ secret: 'k', ip: '203.0.113.9', day: DAY });
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(a, visitorHash({ secret: 'k', ip: '203.0.113.9', day: DAY }));
  assert.notEqual(a, visitorHash({ secret: 'k', ip: '203.0.113.9', day: '2026-12-09' }));
  assert.notEqual(a, visitorHash({ secret: 'other', ip: '203.0.113.9', day: DAY }));
  assert.equal(visitorHash({ secret: undefined, ip: '203.0.113.9', day: DAY }), null);
  assert.equal(visitorHash({ secret: 'k', ip: null, day: DAY }), null);
  assert.equal(utcDay(new Date('2026-12-08T23:59:59Z')), DAY);
});
