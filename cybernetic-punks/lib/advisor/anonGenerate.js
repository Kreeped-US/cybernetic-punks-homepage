// lib/advisor/anonGenerate.js
// Signed-out Marathon advisor generates (Brief 499): 3 per visitor and 40 overall per UTC day.
// The counter is the private advisor_anon_usage table (Brief 501). site_events is publicly readable, so
// visitor hashes and token counts never go there.
//
// FAIL CLOSED: no secret, no IP, or any counter error -> { limit: 'unavailable' } and no model call.
// The slot row is inserted BEFORE the counts are read, so parallel requests see each other and cannot
// pass the limits together.

import { createHmac } from 'node:crypto';

export const ANON_VISITOR_DAILY = 3;
export const ANON_GLOBAL_DAILY = 40;

export function utcDay(now) {
  return (now || new Date()).toISOString().slice(0, 10);
}

// Keyed hash of the IP plus the UTC date; the raw IP is never stored. null when it cannot be made.
export function visitorHash({ secret, ip, day }) {
  if (!secret || !ip || !day) return null;
  return createHmac('sha256', secret).update(day + '|' + ip).digest('hex');
}

// Service-role access to advisor_anon_usage. Every method throws on a database error.
export function anonUsageStore(supabase) {
  async function count(day, hash) {
    let q = supabase.from('advisor_anon_usage').select('id', { count: 'exact', head: true })
      .eq('day', day).in('status', ['reserved', 'done']);
    if (hash) q = q.eq('visitor_hash', hash);
    const { count: n, error } = await q;
    if (error) throw new Error('count failed: ' + error.message);
    return n;
  }
  return {
    async reserve({ day, hash, env }) {
      const { data, error } = await supabase.from('advisor_anon_usage')
        .insert({ day, visitor_hash: hash, env }).select('id').single();
      if (error) throw new Error('reserve failed: ' + error.message);
      return data.id;
    },
    countVisitor: (day, hash) => count(day, hash),
    countAll: (day) => count(day, null),
    async finish(id, fields) {
      const { error } = await supabase.from('advisor_anon_usage').update(fields).eq('id', id);
      if (error) throw new Error('finish failed: ' + error.message);
    },
  };
}

// A count that is not a whole number is a counter error, not zero.
function checked(n) {
  if (!Number.isInteger(n)) throw new Error('count missing');
  return n;
}

// Returns { limit: 'visitor' | 'global' | 'burst' | 'unavailable' } with no model call made, or
// { build, usage }. A model error is rethrown after the slot is settled.
//   generate(opts): runs the model call with opts { maxRetries, onMessage }; returns { build }.
export async function runAnonGenerate({ store, hash, day, env, burstOk, generate, log }) {
  const warn = log || console.error;
  if (!hash) return { limit: 'unavailable' };
  if (!burstOk()) return { limit: 'burst' };

  // If settling fails the row stays 'reserved', which still counts: the limits err on the strict side.
  async function settle(id, fields) {
    try { await store.finish(id, fields); } catch (e) { warn('[advisor] anon slot not settled:', e.message); }
  }

  let id = null;
  let limit = null;
  try {
    id = await store.reserve({ day, hash, env });
    if (checked(await store.countVisitor(day, hash)) > ANON_VISITOR_DAILY) limit = 'visitor';
    else if (checked(await store.countAll(day)) > ANON_GLOBAL_DAILY) limit = 'global';
  } catch (e) {
    warn('[advisor] anon counter error:', e.message);
    limit = 'unavailable';
  }
  if (limit) {
    if (id) await settle(id, { status: 'failed' });
    return { limit };
  }

  // 'done' means the model answered, even if its answer could not be used: that call was billed, so it
  // counts. Otherwise input that forces an unusable answer would be an unlimited paid call.
  const started = Date.now();
  let message = null;
  const usage = () => ({
    model: (message && message.model) || null,
    input_tokens: (message && message.usage && message.usage.input_tokens) ?? null,
    output_tokens: (message && message.usage && message.usage.output_tokens) ?? null,
    duration_ms: Date.now() - started,
  });
  try {
    const { build } = await generate({ maxRetries: 0, onMessage: (m) => { message = m; } });
    const u = usage();
    await settle(id, { status: 'done', ...u });
    return { build, usage: u };
  } catch (e) {
    await settle(id, { status: message ? 'done' : 'failed', ...usage() });
    throw e;
  }
}
