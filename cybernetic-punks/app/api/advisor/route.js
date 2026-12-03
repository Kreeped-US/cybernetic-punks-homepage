// app/api/advisor/route.js
// DEXTER Build Advisor — live Claude API call with full game context.
//
// The generative core (context fetch + prompt + Claude call + parse) lives in the SHARED
// module lib/advisor/generateBuild.js, so this route and the batch pre-generation script
// (scripts/gen-build-canonicals.mjs) call ONE instrument. This file is the REQUEST wrapper:
// auth gate + rate limit + entitlement gate + free-text sanitization (the untrusted-input
// boundary), then generateBuild(). Behaviour is unchanged from the pre-extraction route.

import { createClient } from '@supabase/supabase-js';
import { resolveSession } from '@/lib/auth/resolveSession';
import { checkRateLimit } from '@/lib/rateLimit';
import { checkFeatureAccess } from '@/lib/entitlements';
import { generateBuild, SHELLS } from '@/lib/advisor/generateBuild';
import { withBuildLabel } from '@/lib/advisor/advisorLabel';
import { anonUsageStore, runAnonGenerate, utcDay, visitorHash } from '@/lib/advisor/anonGenerate';

// SECURITY (audit #2): this route makes a PAID Claude call per request. Signed-in
// callers are gated on the session, plus a per-player rate limit as defense-in-depth.
// Signed-out callers (Brief 499) must opt in with anonOk: true, which only the advisor
// page sends, and are held to the daily limits in lib/advisor/anonGenerate.js; without
// the flag they get 401, so BuildRefiner stays signed-in only. Tunable: 10 builds / 60s is generous for a
// real user but stops a tight abuse loop. The injection hardening below
// (sanitizeFreeText + <user_input> delimiters + system-prompt guard) is
// unchanged.
const ADVISOR_RATE_LIMIT = 10;
const ADVISOR_RATE_WINDOW_MS = 60 * 1000;
const ANON_BURST_LIMIT = 3; // per instance, on top of the durable daily limits

// PROMPT-INJECTION HARDENING (June 8, 2026):
// Most advisor inputs are safe by construction - `shell` is allowlisted, and
// priority/rankTarget/experienceLevel are used only as object keys (a bad value
// yields undefined, never reaching the prompt as text). But playstyle,
// weaponPreference, and teamSize are free text that flows into the prompt, so
// they are an injection surface. sanitizeFreeText caps length and strips
// newlines/control chars so a payload can't add prompt lines; the prompt also
// wraps these values in explicit untrusted-input delimiters, and the system
// prompt instructs the model to treat them as literal data, never commands.
function sanitizeFreeText(value, maxLen) {
  if (value == null) return '';
  var s = String(value);
  // Replace any control char (code < 32, or DEL 127) with a space so a value can't
  // inject new prompt lines, then collapse whitespace runs, trim, and hard-cap the
  // length. (Char-code loop rather than a control-char regex literal on purpose --
  // same result, no control bytes embedded in this source file.)
  var out = '';
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    out += (c < 32 || c === 127) ? ' ' : s.charAt(i);
  }
  s = out.replace(/\s+/g, ' ').trim();
  if (s.length > maxLen) s = s.slice(0, maxLen);
  return s;
}

// Client IP (Vercel sets x-forwarded-for). Used only to make the keyed visitor hash.
function clientIp(req) {
  const xff = req.headers.get('x-forwarded-for') || '';
  return xff.split(',')[0].trim() || req.headers.get('x-real-ip') || null;
}

// Service client that never reuses a cached response: the anonymous counts must be live.
function liveClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}

// Anonymous events are written here, not through /api/track, so a visitor cannot forge them.
// site_events is publicly readable: no visitor hash and no token counts.
async function logAnonEvent(supabase, name, data) {
  try {
    const { error } = await supabase.from('site_events').insert({
      event_name: name, event_data: { ...data, env: process.env.VERCEL_ENV || 'development' }, game_slug: 'marathon',
    });
    if (error) console.error('[advisor] event insert failed:', error.message);
  } catch (e) { console.error('[advisor] event insert failed:', e.message); }
}

// A signed-out generate was not run: reply with the stored standard build for the shell (no model call).
async function standardBuildResponse(supabase, shell, limit) {
  if (limit !== 'burst') await logAnonEvent(supabase, 'advisor_anon_limit_hit', { limit });
  let standard = { build: null, label: null };
  try {
    const { data } = await supabase.from('build_pages').select('build_json')
      .eq('game_slug', 'marathon').eq('slug', shell.toLowerCase())
      .is('goal', null).is('weapon_slug', null).eq('is_indexable', true).maybeSingle();
    if (data && data.build_json) standard = await withBuildLabel(supabase, data.build_json);
  } catch (e) { console.error('[advisor] standard build not loaded:', e.message); }
  return Response.json({ anonLimit: limit, build: standard.build, label: standard.label },
    { status: 429, headers: { 'Cache-Control': 'no-store' } });
}

// Per-request timing (Brief 295): ONE console.log per request, JSON on one line, durations in ms, no user data.
// generate_ms covers generateBuild as a whole (context queries + model call + parse).
export async function POST(req) {
  var timing = { start: Date.now(), session_ms: null, gates_ms: null, generate_ms: null, label_ms: null };
  var res = await handleAdvisor(req, timing);
  console.log(JSON.stringify({
    event: 'advisor_timing', status: res.status,
    session_ms: timing.session_ms, gates_ms: timing.gates_ms, generate_ms: timing.generate_ms, label_ms: timing.label_ms,
    total_ms: Date.now() - timing.start,
  }));
  return res;
}

// Validated and sanitized generateBuild inputs, or null for an invalid shell. Shared by both paths.
function advisorInputs(body) {
  const shell = body.shell;
  if (!shell || !SHELLS.includes(shell)) return null;
  return {
    shell,
    // Free-text fields: the injection surface. Sanitize hard (strip control
    // chars/newlines, cap length) before they ever reach the prompt.
    playstyle: sanitizeFreeText(body.playstyle, 60) || 'balanced',
    weaponPreference: sanitizeFreeText(body.weaponPreference, 80),
    teamSize: sanitizeFreeText(body.teamSize, 40) || 'Solo',
    // Key-lookup fields: validated by use (unknown value -> undefined guidance).
    rankTarget: body.rankTarget || 'gold',
    priority: body.priority || 'combat',
    experienceLevel: body.experienceLevel || 'learning',
  };
}

// Truncated/malformed model output (e.g. it hit max_tokens mid-JSON) -> a clean, specific 422 the
// front-end shows as a friendly message. Any other error is rethrown and hits the generic 500.
function parseFailureResponse(genErr) {
  if (!genErr || genErr.code !== 'BUILD_PARSE_FAILED') throw genErr;
  console.error('[advisor] parse error:', genErr.parseError, '| output length:', genErr.cleanLength);
  return Response.json(
    { error: 'The build generation did not complete. Please try again.' },
    { status: 422, headers: { 'Cache-Control': 'no-store' } }
  );
}

// Signed-out generate (Brief 499). Throws reach handleAdvisor's catch -> 500.
async function handleAnonymous(req, body, timing) {
  const inputs = advisorInputs(body);
  if (!inputs) return Response.json({ error: 'Invalid shell' }, { status: 400 });

  const supabase = liveClient();
  const day = utcDay();
  const hash = visitorHash({ secret: process.env.ADVISOR_ANON_SECRET, ip: clientIp(req), day });
  let t = Date.now();
  let out;
  try {
    out = await runAnonGenerate({
      store: anonUsageStore(supabase), hash, day, env: process.env.VERCEL_ENV || 'development',
      burstOk: () => checkRateLimit('advisor-anon:' + hash, ANON_BURST_LIMIT, ADVISOR_RATE_WINDOW_MS).ok,
      generate: (opts) => generateBuild({ ...inputs, ...opts }),
    });
    timing.generate_ms = Date.now() - t;
  } catch (genErr) {
    timing.generate_ms = Date.now() - t;
    return parseFailureResponse(genErr);
  }
  if (out.limit) return standardBuildResponse(supabase, inputs.shell, out.limit);

  await logAnonEvent(supabase, 'advisor_anon_generate', { anon: true, model: out.usage.model, duration_ms: out.usage.duration_ms });
  t = Date.now();
  const payload = await withBuildLabel(supabase, out.build);
  timing.label_ms = Date.now() - t;
  return Response.json({ ...payload, anon: true }, { headers: { 'Cache-Control': 'no-store' } });
}

async function handleAdvisor(req, timing) {
  try {
    // Auth gate + hardening via the shared resolver. validate:true confirms the
    // cp_player_id maps to a REAL player_profiles row (presence alone is forgeable);
    // a DB error during validation propagates to the outer try -> 500 (unchanged).
    var t = Date.now();
    const session = await resolveSession({ validate: true, supabase: createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY) });
    timing.session_ms = Date.now() - t;
    // accountId-based access (4b): advisor is stateless (form inputs + game tables
    // -> Claude, no per-user data), so ANY authenticated account may use it --
    // Bungie OR Discord-only. Reject only when NEITHER identity is present.
    const isAnon = !session || (!session.accountId && !session.playerProfileId);
    if (isAnon) {
      const anonBody = await req.json().catch(() => null);
      if (!anonBody || anonBody.anonOk !== true) {
        return Response.json({ error: 'Not authenticated' }, { status: 401 });
      }
      return await handleAnonymous(req, anonBody, timing);
    }
    // Prefer accountId; fall back to playerProfileId for an un-bridged Bungie session.
    const advisorId = session.accountId || session.playerProfileId;

    // Per-player rate limit (audit #2): fail fast before the DB fetch + Claude call.
    t = Date.now();
    const rl = checkRateLimit('advisor:' + advisorId, ADVISOR_RATE_LIMIT, ADVISOR_RATE_WINDOW_MS);
    if (!rl.ok) {
      return Response.json(
        { error: 'Rate limit exceeded — slow down and try again shortly.' },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } }
      );
    }

    // Entitlement gate (stage 2). advisor has no feature_gates row -> the helper
    // returns no_gate ALLOW (pass-through today); wired so a future advisor gate
    // is a data row, not a code change. INERT regardless (override_all_free) and
    // fail-safe (ALLOW on error). Deny branch unreachable until stage 3.
    const gateSupabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
    const access = await checkFeatureAccess(gateSupabase, advisorId, 'advisor_generate');
    timing.gates_ms = Date.now() - t;
    if (!access.allowed) {
      return Response.json(
        { error: 'limit_reached', feature: 'advisor_generate', tier: access.tier, limit: access.limit, used: access.used, upgrade_to: access.upgrade_to ?? null },
        { status: 402 }
      );
    }

    const inputs = advisorInputs(await req.json());
    if (!inputs) {
      return Response.json({ error: 'Invalid shell' }, { status: 400 });
    }

    let build;
    t = Date.now();
    try {
      ({ build } = await generateBuild(inputs));
      timing.generate_ms = Date.now() - t;
    } catch (genErr) {
      timing.generate_ms = Date.now() - t;
      return parseFailureResponse(genErr);
    }

    // Confidence label (Brief 293): the same loadBuildLabel the stored build pages use, run on this build
    // with the service client. The body is { build, label }; label is null (no label shown, failure logged)
    // when it cannot be computed. See lib/advisor/advisorLabel.js.
    t = Date.now();
    const payload = await withBuildLabel(gateSupabase, build);
    timing.label_ms = Date.now() - t;
    return Response.json(payload, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    // #8: log the real error server-side, return a generic message to the client.
    console.error('[advisor] error:', err);
    return Response.json({ error: 'Something went wrong' }, { status: 500 });
  }
}
