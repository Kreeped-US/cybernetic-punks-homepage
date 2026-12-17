import { callEditor, buildMirandaPrompt, getStoreRegistry } from '@/lib/editorCore';
import { notifyIntelFeed, notifyMetaUpdate, notifyPatchNotes, notifyRankedIntel } from '@/lib/discord';
import { sendCronFailureAlert } from '@/lib/alertEmail';
import { sendOpsAlert } from '@/lib/opsNotify';
import { emitDraftsDigest } from '@/lib/opsDigest';
import { recordCronRun } from '@/lib/cronRunLog';
import { runDailyGscPull, runQueryGscPull } from '@/lib/gsc/dailyPull';
import { createClient } from '@supabase/supabase-js';
import { gatherAll } from '@/lib/gather/index';
import { buildBlockRegistry, resolveCitedBlocks, storeRowCitationEnabled, validateRecommendations } from '@/lib/gather/blockId';
import { heldForReviewApplies, heldForReviewAppliesForGame, heldPublishState } from '@/lib/content/heldForReview';
import { classifyDurability, isResetRestricted, buildDurablePatchBlock, buildDurabilitySelfSelectBlock } from '@/lib/content/durabilityGate';
import { getGameConfig, getGenerationGames } from '@/lib/games';
import { precomputeHistoricalContext, fetchHistoricalContext, formatHistoricalContextBlock } from '@/lib/gather/historicalContext';
import { precomputeQualityMetrics } from '@/lib/qualityMetrics';
import { logCoverageShadow } from '@/lib/coverageShadow';
import { checkBodyIntegrity, summarizeProblems } from '@/lib/content/bodyIntegrity';
import { frameHeadline, finalizeKeywordMatch } from '@/lib/keywordFraming';
import { gateDraftForInsert } from '@/lib/gsc/insertGate';
import { emitKeywordHeartbeat } from '@/lib/keywordHeartbeat';
import { loadSurvivorCorpus, findCorpusDuplicate } from '@/lib/content/dedupGate';
import { buildOverviewOwnershipBlock } from '@/lib/content/topicBucket';
import { runGateLogPass } from '@/lib/content/gateLogPass';
import { runAssignmentGate } from '@/lib/content/assignmentGate';
import { buildCandidateDirectiveObject, selectQueuedCandidates } from '@/lib/content/candidateAssignment';
import { fetchVerifiedStatBlock } from '@/lib/content/grounding';
import { computeWeaponTiers } from '@/lib/weapons/tierModel';
import { buildTierSnapshotRows } from '@/lib/content/tierSnapshots';
import { chooseNote } from '@/lib/content/chooseNote';
import { nexusMaintainsTierList } from '@/lib/editors/nexusTierList';
import { checkVoice } from '@/lib/content/voiceCheck';
import { authorizeCron } from '@/lib/security/cronAuth';
import { splitPreviews, withoutPreviewText } from '@/lib/content/previewGuard';
import { isPatchCovered, siteEventMarkerExists, patchKeysFor, markPatchCovered, patchOverrideActive, patchGatedRunDecision, patchKeyColumnReady } from '@/lib/content/patchCoverage';

export const dynamic = 'force-dynamic';

// The game this cron cycle is producing for. Gap 2 Phase A: sourced from the
// per-game config registry (lib/games) instead of a bare literal. Drives the
// gather sources, the relevance filter, fetchGameContext scoping, the editor
// roster, and the game_slug stamped on inserts + no-repeat/synthesis reads, so
// a DMZ editor would read DMZ's prior articles, not Marathon's.
//
// STAGE 3: the game is selected by the explicit generation switch
// (editorial.generateNews) via getGenerationGames() -- NOT a hardcoded default and
// NOT any SEO/indexable signal. getGenerationGames() returns ['marathon', 'wardogs'] today
// (wardogs joined generation 2026-09-17).
//
// PHASE D (per-game cron): the module-level values below are the DEFAULT (the first
// generation-active game). GET(req) RE-SELECTS per request from the ?game= query
// param, fail-closed to generation-active games (see the selection block in GET).
// The declaration stays module-level because processEditor() + GET() close over it;
// only the SELECTION moves into GET. No ?game= param -> these defaults, byte-identical
// to the prior behavior. Every request sets them explicitly (param or default), so a
// warm lambda never leaks a prior request's game. `var` (not const) so GET can reassign.
var GENERATION_SLUGS = getGenerationGames();
var PRODUCING_GAME = getGameConfig(GENERATION_SLUGS[0]);
var PRODUCING_GAME_SLUG = PRODUCING_GAME.slug;

var TIER_ORDINAL = { S: 5, A: 4, B: 3, C: 2, D: 1 };

// AI editor-comment generator: FULLY REMOVED (Brief 2d, 2026-09-21). Halted in Brief 1b, then the
// generator + voices were deleted (Brief 2a-voice) and the display + call site removed here. The
// stored article_comments rows are purged by operator SQL. No comment code remains.

// GRACEFUL provenance_tier gate (Build 2): feed_items.provenance_tier is added by a SEPARATE
// operator-run migration (docs/migrations/2026-09-18-feed-items-provenance-tier.sql). Setting a
// column that does not exist yet would FAIL the whole draft insert, so we probe ONCE (cached) and
// only write provenance_tier when the column is live. Before the migration this no-ops -- NEXUS still
// produces normally, just without the tier set (the ArticleProvenanceBadge then renders nothing).
var _provenanceColReady = null; // null = not yet probed; true/false once known
async function provenanceColumnReady(sb) {
  if (_provenanceColReady !== null) return _provenanceColReady;
  try {
    var r = await sb.from('feed_items').select('provenance_tier').limit(1);
    _provenanceColReady = !r.error;
  } catch (e) {
    _provenanceColReady = false;
  }
  return _provenanceColReady;
}

function tierOrdinal(tier) {
  return TIER_ORDINAL[tier] || 0;
}

// Shell tier is a DETERMINISTIC CODE FACT, not a model output (2026-07-20). The
// prompt rule was "tier = the HIGHER of ranked_tier_solo and ranked_tier_squad",
// which is a mechanical max() the model kept performing (and twice defaulted to a
// confident 'A' when both inputs were null -- Rook, Sentinel). Those inputs live
// only in shell_stats now, so tier is derived here from the source of truth.
//
// EXPLICIT NULL when there is no basis: both inputs null -> null tier (the shell
// is not on the ranked ladder). NO 'B' default -- that default is exactly what
// this replaces. Weapons are a DIFFERENT case (no solo/squad exists) and keep
// their model-authored tier; this is shell-only.
function deriveShellTier(solo, squad) {
  var candidates = [solo, squad].filter(function(v) {
    return v != null && TIER_ORDINAL[v] !== undefined;
  });
  if (candidates.length === 0) return null;
  return candidates.sort(function(a, b) { return TIER_ORDINAL[b] - TIER_ORDINAL[a]; })[0];
}

function computeTrend(newTier, oldTier) {
  if (!oldTier) return 'stable';
  var diff = tierOrdinal(newTier) - tierOrdinal(oldTier);
  if (diff > 0) return 'up';
  if (diff < 0) return 'down';
  return 'stable';
}

function generateSlug(headline) {
  var base = headline
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
    .substring(0, 70);
  var hash = Date.now().toString(36).slice(-4);
  return base + '-' + hash;
}

// PATCH KEY: see lib/content/patchCoverage.js patchKeysFor -- ONE function for every patch_key read and
// write (patch_covered / patch_regrade / patch_discord markers + feed_items.patch_key). The former local
// patchKey() (title-prefix) survives there as legacyPatchKey and is still MATCHED, never written.

// MEDIA ATTACHMENT REMOVED (Fable ruling: source_url must be a content-verified
// primary source, or null). The editor is shown only video/clip METADATA (title,
// channel, short description; "you did NOT watch it"), so neither an editor-named
// pick nor a positional pool clip is verification. Every unverified-embed attachment
// is removed:
//   - path 3, the YouTube POOL_SLOT positional fallback (NEXUS->[0]/DEXTER->[1]) +
//     its cross-cycle no-repeat scan -- attached a trending pool clip with NO relation
//     to the article subject.
//   - path 2, the editor-named source_video_id -> youtube.com/watch URL -- a
//     metadata pick, not verification.
//   - the Twitch branch -- clip_url is an attention-signal COMMUNITY clip, the same
//     unverified-embed class (the editor never watched it either).
// The hardcoded 'YOUTUBE' source label is gone: with no verified media, source,
// source_url, and thumbnail are ALL null. verified_source (the cited-blocks provenance
// chain, resolved separately below) is the ONLY source of truth and is untouched.
function resolveMediaInfo() {
  return { thumbnail: null, source_url: null, source: null };
}

function buildNoRepeatBlock(headlines) {
  if (!headlines || headlines.length === 0) return '';
  return (
    '\n\n--- TOPICS YOU ALREADY COVERED -- DO NOT REPEAT THESE ANGLES ---\n' +
    headlines.map(function(h, i) { return (i + 1) + '. ' + h; }).join('\n') +
    '\nChoose a completely different weapon, shell, strategy, or topic this cycle. ' +
    'If the source material overlaps with a previous topic, find a fresh angle within it. ' +
    'Never reuse an exact title from the list above -- your headline must be a distinct string, not one already used.\n' +
    'This list is INTERNAL editorial guidance ONLY. Never mention, reference, or narrate it in the article -- ' +
    'no "I already covered...", no "the previous article covered...", no "this cycle we\'re doing X instead". ' +
    'Just write the fresh piece on the different angle; the reader must never see that a no-repeat rule shaped it.\n---'
  );
}

// Forward-only publish guards (prevent duplicate-title + empty-body articles).
// MIN_BODY_WORDS: an article below this is treated as empty/near-empty and is NOT
// published. The floor sits well under the shortest LEGITIMATE content (~82-word
// GHOST community blurbs), so it only catches broken/empty bodies, never real
// short pieces. normalizeTitle: case/whitespace-insensitive compare for the exact-
// title collision guard.
var MIN_BODY_WORDS = 50;
function wordCount(s) { return (s || '').trim().split(/\s+/).filter(Boolean).length; }
function normalizeTitle(t) { return (t || '').toLowerCase().replace(/\s+/g, ' ').trim(); }

// ── NEAR-DUPLICATE EVERGREEN GUARD (MIRANDA) ────────────────────────────────
// The exact-title check above only catches BYTE-identical repeats inside the
// recent window. The real re-mint failure it misses: the SAME evergreen guide
// regenerated WEEKS apart with a reworded headline -- e.g. the 44 "Essential
// Weapon Mod Builds for New Runners" pieces published over 22 days, most of them
// outside any last-12 window. This gate compares a candidate headline's TOPIC
// against the editor's FULL recent published history and blocks a clear
// near-duplicate before it publishes.
//
// Method -- Jaccard overlap of significant headline tokens. Chosen over
// embeddings deliberately: it is simple, deterministic, dependency-free, and an
// evergreen re-mint is exactly a same-topic headline restated, so topic-word
// overlap is the right, sufficient signal. No body compare needed -- the re-mint
// headline already collides at ~1.0; the body would only echo that.
//
// Drawing the line (block dupes, never distinct angles):
//   DUP_JACCARD_THRESHOLD 0.7 -- an observed re-mint scores ~0.85-1.0 against an
//     existing piece (the cluster headlines are near-identical). A genuinely
//     distinct angle scores far lower: the shell-role weapon guide
//     ("Marathon Weapon Mods for New Runners - Combat and Extraction Builds by
//     Shell Role") tops out ~0.45 against the generic weapon-class cluster, so it
//     PASSES with a 0.25 margin. The threshold sits in the empty gap between the
//     two, and is skewed to UNDER-block: cross-phrasing variants (e.g. a
//     "Weapon Mods Guide" restatement, ~0.4) slip through to Phase 2 cleanup
//     rather than risk suppressing a real new piece.
//   DUP_MIN_SHARED_TOKENS 3 -- require real topic overlap, not a 2-word
//     coincidence spiking Jaccard on short headlines.
//   DUP_HISTORY_LIMIT 500 -- compare against the editor+game's last 500 published
//     headlines (~months of MIRANDA output) so a topic covered weeks ago is still
//     caught. The last-12 window is exactly why the re-mints slipped through.
// SUBJECT WEIGHTING (July 2026 refinement): plain Jaccard proved to over-score
// distinct per-SUBJECT variants sharing a rigid template -- the real per-weapon
// Rook builds (M77 / Repeater HPR / Twin Tap HBR) are genuinely distinct content
// but hit ~0.8 on the "Marathon Rook Build Best Ranked Solo Loadout With The..."
// boilerplate alone. Fix: weight each token by corpus rarity (IDF over the SAME
// 500-headline history the guard already fetches -- no extra query, and the
// corpus self-updates as MIRANDA publishes). Template scaffolding ("build",
// "ranked", "guide", "best") appears in dozens of headlines -> near-zero weight;
// the distinguishing subject ("m77", "repeater", "twin", "tap") appears in one
// or two -> dominant weight. Score = weighted Jaccard: idf-sum(shared) /
// idf-sum(union). Verified on production headlines: true re-mints (identical
// token sets) still score 1.0 -> blocked; the same-weapon Impact HAR dupe pair
// still collides at 1.0; distinct per-weapon Rook variants drop from ~0.8 to
// ~0.2-0.3 -> pass; -no19's distinct angle drops from 0.33 -> pass by a wider
// margin. The threshold itself is unchanged.
// The thresholds + the token-Jaccard scorer + this guard were EXTRACTED 2026-08-21 into
// lib/content/dedupGate.js as the roster-wide Layer 1 gate (findCorpusDuplicate). The
// rationale above still holds; it now governs the whole-surviving-corpus gate wired in
// processEditor below (0.7 hard-block, 0.5-0.7 review-band log, editor-agnostic).

// topicTokens + buildIdfMap + topicJaccard now live in lib/topicTokens.js
// (imported at the top of this file). They were EXTRACTED so this guard, the
// cross-editor rare-token duplicate check in lib/coverageShadow.js, AND the
// network-wide novelty check in lib/content/novelty.js share ONE tokeniser +
// scorer -- copies would drift and their scores would stop being comparable.
// Behaviour is unchanged; the 0.7 threshold below is still calibrated against
// the same transform.

// findDuplicateEvergreen (the MIRANDA-only, own-editor-history guard) was EXTRACTED +
// generalised into lib/content/dedupGate.js as findCorpusDuplicate -- now roster-wide,
// scored against the WHOLE surviving corpus, loaded once per run and same-run-aware.
// See the wired call in processEditor below.

// config (optional): the producing game. A game WITHOUT a NEXUS tier table (lib/editors/nexusTierList.js)
// drops the "For NEXUS: adjust tier placements" line; a tier game, or a call without config, keeps it.
// previewOnly: every item is a preview, so there are no live changes to grade.
function buildPatchPriorityBlock(patchItems, config, previewOnly) {
  if (!patchItems || patchItems.length === 0) return '';
  var nexusTierLine = !previewOnly && (config === undefined || nexusMaintainsTierList(config))
    ? 'For NEXUS: adjust tier placements to account for any balance changes. '
    : '';
  return (
    '\n\n--- PRIORITY OVERRIDE: NEW OFFICIAL {{cnp:dev^}} UPDATE DETECTED ---\n' +
    'The following {{cnp:dev}} communications were just published:\n' +
    patchItems.map(function(p) {
      return '- ' + p.title + (p.url ? ' -- ' + p.url : '');
    }).join('\n') +
    '\nYour article THIS CYCLE must reflect this update. ' +
    nexusTierLine +
    'For DEXTER: flag any builds that are buffed or nerfed. ' +
    'For CIPHER: assess ranked impact -- what plays are stronger or weaker now. ' +
    'For GHOST: report the patch\'s actual contents factually from the official notes above. ' +
    'Characterize community reaction ONLY if real reactions are present in the community sources provided to you this cycle (a provided Reddit thread, a provided Steam review). ' +
    'If no community reactions to this patch are in your sources yet, say so plainly -- e.g. that the patch just landed and player reaction is not yet available -- and do NOT invent reactions, quotes, usernames, or sentiment. A short, accurate "patch just dropped, reaction pending" piece is correct; a fabricated reaction is not. ' +
    'This patch context takes priority over all other topics.\n---'
  );
}

// -- BUILD DIRECTIVE BLOCK --
// Standard directives give the editor a topic + optional URL and let it write
// from its normal sources. Creator-spotlight directives are fundamentally
// different and SAFETY-CRITICAL: they are about real, named people, so the
// editor must write STRICTLY from the vetted source_text the human provided
// and must not add, infer, or invent anything about the creator. This is the
// guard that prevents fabricated drama/quotes about real individuals.
function buildDirectiveBlock(directive) {
  if (!directive) return '';

  if (directive.directive_type === 'creator_spotlight') {
    return buildCreatorSpotlightBlock(directive);
  }

  var block = '\n\n--- EDITOR DIRECTIVE -- THIS IS YOUR ASSIGNED TOPIC THIS CYCLE ---\n';
  block += 'You have been given a specific article assignment. This overrides your normal content selection.\n\n';
  block += 'ASSIGNMENT: ' + directive.instruction + '\n';
  if (directive.url) {
    block += 'SOURCE URL: ' + directive.url + '\n';
    block += 'Visit or reference this URL in your analysis. This is the primary source for your article.\n';
  }
  block += '\nWrite your article specifically about this topic. Do not default to generic meta analysis or build content -- cover this directive directly and thoroughly.\n---';
  return block;
}

// -- BUILD CREATOR SPOTLIGHT BLOCK (SAFETY-CRITICAL) --
// The article is about a real, named content creator. The ONLY permitted
// source of facts is the vetted source_text the human editor supplied. The
// creator_info object carries the creator's name and canonical profile URLs,
// used for accurate attribution/tagging and (downstream) Person/sameAs schema.
// Hard rules: write only from source_text; never invent quotes, events,
// drama, dates, numbers, or claims not present in it; tag only the named
// creator with the provided URLs.
function buildCreatorSpotlightBlock(directive) {
  var ci = directive.creator_info || {};
  var block = '\n\n--- CREATOR SPOTLIGHT DIRECTIVE -- WRITE STRICTLY FROM VETTED SOURCE ---\n';
  block += 'This is an assigned article about a REAL, NAMED content creator. It overrides your normal content selection.\n\n';

  if (directive.instruction) {
    block += 'ANGLE / ASSIGNMENT: ' + directive.instruction + '\n\n';
  }

  block += 'VETTED SOURCE TEXT (the ONLY permitted source of facts for this article):\n';
  block += '"""\n' + (directive.source_text || '(none provided)') + '\n"""\n\n';

  if (ci.name) {
    block += 'CREATOR: ' + ci.name + '\n';
    var links = [];
    if (ci.youtube) links.push('YouTube: ' + ci.youtube);
    if (ci.x) links.push('X/Twitter: ' + ci.x);
    if (ci.twitch) links.push('Twitch: ' + ci.twitch);
    if (ci.other) links.push('Other: ' + ci.other);
    if (links.length > 0) {
      block += 'CANONICAL PROFILES (use for accurate attribution; do not alter or invent handles):\n  ' + links.join('\n  ') + '\n';
    }
  }

  if (directive.url) {
    block += 'REFERENCE URL: ' + directive.url + '\n';
  }

  block += '\nABSOLUTE RULES FOR THIS ARTICLE:\n';
  block += '1. Write ONLY from the vetted source text above. It is the single source of truth.\n';
  block += '2. Do NOT add, infer, embellish, or invent ANY fact, quote, event, date, number, claim, or piece of "drama" that is not explicitly present in the vetted source text. This article is about a real person; inventing or distorting what they said or did is strictly prohibited.\n';
  block += '3. If a detail is not in the source text, do not include it. A shorter, fully-accurate article is correct; a padded one with invented specifics is not.\n';
  block += '4. Refer to the creator by the exact name provided. Do not invent alternate handles, real names, or affiliations.\n';
  block += '5. You may write engagingly and add neutral framing/context about {{cnp:game}} itself (using your verified game knowledge), but every claim ABOUT THE CREATOR or the events described must trace directly to the vetted source text.\n';
  block += '6. Do NOT inflate the creator\'s achievement beyond the source. If the source states a level or number, do not call it a "cap," "max," or "the highest" unless the source explicitly says so. Do not state or imply the creator plays a particular mode (e.g. ranked), holds a status, or has a reputation that the source did not establish. Stick to exactly what the source claims, no more.\n';
  block += '7. STRUCTURE: break the article into sections. Write each section header on its OWN LINE as **HEADER TEXT** with a blank line before and after it. Never put a header on the same line as body text, and never glue a header to the paragraph that follows. Separate paragraphs with a blank line.\n';
  block += '---';
  return block;
}

function buildCurrentTierStateBlock(currentTiers, shouldRegrade) {
  if (!currentTiers || currentTiers.length === 0) {
    return '';
  }

  var weapons = currentTiers.filter(function(t) { return t.type === 'weapon'; });
  var shells = currentTiers.filter(function(t) { return t.type === 'shell'; });

  var block = '\n\n--- CURRENT TIER STATE (from prior NEXUS regrade) ---\n';
  block += 'This is the tier list as you last set it. Treat it as your prior reasoning.\n\n';

  if (shells.length > 0) {
    block += 'SHELLS:\n';
    shells.forEach(function(s) {
      block += '  ' + s.name + ' - Tier ' + s.tier + (s.note ? ' (' + s.note + ')' : '') + '\n';
    });
  }

  if (weapons.length > 0) {
    block += '\nWEAPONS:\n';
    weapons.forEach(function(w) {
      block += '  ' + w.name + ' - Tier ' + w.tier + (w.note ? ' (' + w.note + ')' : '') + '\n';
    });
  }

  if (shouldRegrade) {
    block += '\nYou are GRADING TODAY. The full meta_update array must be returned. ';
    block += 'When you change a tier from the current state above, you must be able to justify the move based on patch context, community signal, or stat changes you reference in your article body. ';
    block += 'Most items should remain at their current tier - move tiers only when the evidence supports it.';
  } else {
    block += '\nYou are NOT regrading today (NEXUS regrades the tier list once per 24 hours unless a patch is detected). ';
    block += 'Write your meta analysis article using this current tier state as context, but DO NOT return a meta_update array - or return an empty array. ';
    block += 'Your article should reflect movement and patterns visible in current sources, not propose new tier assignments.';
  }

  block += '\n---';
  return block;
}

// ── COVERAGE REGISTRY: SHADOW MODE (Unit 4) ─────────────────────────────────
//
// LOG ONLY. This does not block, skip, or alter a single publish. It records
// what enforcement WOULD have done so Unit 5 has real data to decide on.
//
// WHY SHADOW FIRST: lib/coverage.js scores 20/20 on the regression fixture, but
// that fixture only proves we recognise KNOWN duplicates. It proves nothing about
// FALSE blocks on a genuinely new angle covering an existing entity. Turning
// enforcement on off the back of a passing fixture would be exactly the mistake
// this project keeps catching: trusting a detector's score instead of measuring
// it against reality.
//
// WHAT WE ARE MEASURING (intent, so it survives):
//   1. WOULD_BLOCK RATE   -- how often would enforcement have fired at all?
//   2. THE OVER-BLOCK RISK -- of those would-blocks, how many are genuinely novel
//      angles that SHOULD have published? This is the question the 20/20 fixture
//      could not answer, and the only reason shadow mode exists.
//   3. UNCLASSIFIED RATE on NEW content vs the 41.6% corpus baseline (measured
//      2026-07-18 over 1,282 live articles).
//
// FAIL-OPEN IS CORRECT HERE, AND ONLY HERE. If this check throws, we log and keep
// publishing. Shadow mode must never be able to stop the pipeline -- an
// observability probe that can take down generation is worse than no probe.
// DO NOT "fix" this to fail-closed: fail-CLOSED is the deliberate policy for Unit
// 5 ENFORCEMENT, a separate change. Until then, open is the point.
//
// PLACEMENT: called immediately before the feed_items insert, AFTER the existing
// body-length / exact-title / MIRANDA near-duplicate guards. That is deliberate
// -- it measures the INCREMENTAL effect of coverage enforcement on articles that
// currently DO publish, rather than double-counting pieces another guard already
// stopped.
//
// UNIT 4b: the probe itself now lives in lib/coverageShadow.js, shared with the
// three script write paths (VANTAGE auto/manual, DMZ news) that bypass this route
// entirely. One implementation so the derivation and record shape cannot drift
// between paths; see that module for the choke-point reasoning.

// Per-generation token/cost record -> site_events 'article_generation' (no DDL: existing table).
// event_data = { editor, outcome, model, input_tokens, output_tokens, thinking_tokens, stop_reason,
// est_cost_usd, attempts? }. No _meta (an API error before any response) -> nothing to log.
async function logArticleGeneration(supabase, editorName, result) {
  var meta = result && result._meta;
  if (!meta) return;
  var outcome = result._error ? result._error + (result._reason ? ':' + result._reason : '') : 'complete';
  // VOICE CHECK (2026-10-06, LOG-ONLY): first-person and self-narration counts for the generated body,
  // added to the event payload only (lib/content/voiceCheck.js). Never blocks, retries or changes what
  // publishes. An exempt editor (NEXUS) logs voice_first_person null (not measured).
  var voice = {};
  try {
    if (result && typeof result.body === 'string' && result.body) {
      var v = checkVoice(result.body, editorName);
      voice = {
        voice_first_person: v.firstPersonExempt ? null : v.firstPersonCount,
        voice_first_person_samples: v.firstPersonSamples,
        voice_self_narration: v.selfNarrationCount,
        voice_self_narration_samples: v.selfNarrationSamples,
      };
    }
  } catch (vErr) {
    console.log('[CRON] voice check skipped (non-fatal): ' + (vErr && vErr.message));
  }
  try {
    var res = await supabase.from('site_events').insert({
      game_slug: PRODUCING_GAME_SLUG,
      event_name: 'article_generation',
      event_data: Object.assign({ editor: editorName, outcome: outcome }, meta, voice),
    });
    if (res && res.error) console.log('[CRON] article_generation log failed (non-fatal): ' + res.error.message);
  } catch (e) {
    console.log('[CRON] article_generation log failed (non-fatal): ' + (e && e.message));
  }
}

async function processEditor(editorName, prompt, rawData, supabase, regradeContext, directive) {
  if (!prompt) {
    return { editor: editorName, success: false, error: 'No data gathered' };
  }

  try {
    var result;

    if (editorName === 'MIRANDA') {
      // FIX B (2026-10-01): PRE-generation steer for SELF-SELECT. When MIRANDA has NO assigned
      // directive (she self-selects -- only reachable when the game sets allowSelfSelect), inject the
      // entity-overview OWNERSHIP block built from the SAME overviewIndex the dedup gate uses, so she
      // does not burn a cycle re-minting an overview of an entity that already owns one (the Marathon
      // Vandal-shell repeat). A directive-driven cycle skips it (her topic is already fixed). Empty
      // index / missing corpus -> '' -> no block. The post-generation overview-bucket gate STAYS as
      // the backstop. See lib/content/topicBucket.js buildOverviewOwnershipBlock.
      var overviewOwnershipBlock = '';
      if (!(prompt && prompt._directive) && rawData.dedup && rawData.dedup.overviewIndex) {
        try {
          overviewOwnershipBlock = buildOverviewOwnershipBlock(rawData.dedup.overviewIndex, {});
        } catch (obErr) {
          console.log('[FIX-B] overview-ownership steer skipped (non-fatal): ' + (obErr && obErr.message));
        }
      }
      var mirandaPrompt = buildMirandaPrompt({ ...prompt, xData: rawData.xData || null, overviewOwnershipBlock: overviewOwnershipBlock });
      result = await callEditor('MIRANDA', mirandaPrompt, supabase, PRODUCING_GAME);
    } else {
      result = await callEditor(editorName, prompt, supabase, PRODUCING_GAME);
    }

    // TOKEN + COST LOG (2026-10-05): one site_events 'article_generation' row per generation (model,
    // tokens, stop_reason, est cost from lib/models.js). Non-fatal; never changes the outcome.
    await logArticleGeneration(supabase, editorName, result);

    // GENERATION INCOMPLETE (Claude 5.x completeness guard, lib/content/articleRequest.js): truncated
    // (max_tokens), no tool_use, or empty body -> NOT inserted. A recognized RESULT skip
    // (RESULT_SKIP_REASONS 'generation_incomplete', lib/cronOutcomeDecision.mjs): no outage alert.
    if (result && result._error === 'generation_incomplete') {
      console.warn('[CRON] ' + editorName + ' generation incomplete (' + result._reason + ', stop_reason '
        + result._stop_reason + ') -- NOT inserted; counted as a legitimate skip.');
      return { editor: editorName, success: false, skipped: true, skipReason: 'generation_incomplete',
        error: 'generation incomplete: ' + result._reason + ' (stop_reason ' + result._stop_reason + ')' };
    }

    if (!result || !result.headline || result._parseError) {
      console.log('[CRON] ' + editorName + ' failed: ' + JSON.stringify(result).slice(0, 200));
      // Surface the SPECIFIC failure reason (404/model error, rate limit, no
      // tool_use, parse error) so the alert email is actionable rather than a
      // generic "parse error". callEditor returns {_error, _message/_stop_reason}
      // on an API/tool failure.
      var reason;
      if (result && result._error) {
        reason = result._error + (result._message ? ': ' + String(result._message).slice(0, 300)
          : (result._stop_reason ? ' (stop_reason: ' + result._stop_reason + ')' : ''));
      } else if (result && result._parseError) {
        reason = 'parse error';
      } else {
        reason = 'missing headline';
      }
      return { editor: editorName, success: false, error: reason };
    }

    var media = resolveMediaInfo();
    console.log('[CRON] ' + editorName + ' media: thumbnail=' + (media.thumbnail ? 'YES' : 'NULL') + ' source=' + media.source);

    // KEYWORD FRAMING -- pass 2. See lib/keywordFraming.js for the design.
    //
    // POSITION: BEFORE insertData, so headline and generateSlug pick up the final
    // string, and before the dedup gates and the coverage shadow log, which must all
    // see the headline that actually publishes. (resolveMediaInfo no longer reads the
    // headline -- media attachment was removed -- so the old "after resolveMediaInfo"
    // ordering constraint no longer applies.)
    //
    // result.headline is REASSIGNED so every downstream consumer inherits the final
    // string with no further edits. framing.original keeps the pass-1 headline.
    // FAIL-OPEN: framing.headline is always a usable string, so this cannot block
    // publication. Inert while keyword_targets is empty.
    var framing = await frameHeadline(supabase, {
      gameSlug: PRODUCING_GAME_SLUG,
      headline: result.headline,
      body: result.body,
    });
    if (framing.applied) {
      console.log('[keyword] ' + editorName + ' FRAMED "' + framing.original + '" -> "' + framing.headline + '" (' + framing.keyword + ')');
      result.headline = framing.headline;
    }

    // ── PRE-PUBLISH CORROBORATION GATE (Phase 2a) -- per-game mode ──────────────
    // Runs classifyCorroboration on THIS draft vs the game store, then decideGate (pure)
    // decides publish-vs-hold by the PRODUCING GAME's mode (lib/games/<game>.prePublishGate):
    //   Marathon 'log-only'   -> fail-OPEN: logs, NEVER holds, publishes regardless (Phase 1).
    //   DMZ      'fail-closed' -> the moat: a hold-class finding OR a gate-infra THROW HOLDS
    //                            (is_published=false, gate_status='held'); gate-down = hold+alert.
    //
    // THE SEVER: there is NO path where the gate mode is 'fail-closed' and the draft reaches
    // is_published:true without a clean decideGate pass. A loader/classifier throw sets
    // gateThrew=true (NOT swallowed-then-publish) -> decideGate holds it. The single source of
    // is_published / gate_status / gate_findings for the insert is gateDecision (below).
    //
    // Phase 2a: the DMZ store is EMPTY (loadDMZStore + DMZ extractors are Phase 3) so a real DMZ
    // hold via findings is inert until then; the hold PLUMBING + the throw-holds sever are live.
    // Phase 2b: TWO-STAGE detector. classifyCorroboration = Stage 2 (precise triples ->
    // CONTRADICTED/UNCORROBORATED). detectUnparseable = Stage 1 (high-recall hard-stat sentences)
    // minus Stage 2 -> UNPARSEABLE findings + the GAP METRIC (the gate's live blindness measure).
    // All findings feed decideGate; its HOLD_CLASSES now = CONTRADICTED + UNCORROBORATED +
    // UNPARSEABLE. The hold plumbing (decideGate, the sever, gate_status) is UNCHANGED.
    var gateMode = PRODUCING_GAME.prePublishGate || 'off';
    var gateDraftSlug = generateSlug(result.headline);
    // SHARED GATE (Phase 4): the classify + two-stage detect + decideGate that used to be inline
    // here is now runGate(store, draft) -- the SAME gate the release cron calls (held-by = freed-by).
    // MODE + verifiedOnly are DERIVED inside runGate (from draft.game_slug), never passed. The store
    // loads FULL (recognition-preserving); the verified-only bar is the classifier demotion, not a
    // row-filter (3a amendment). This block is behavior-identical to the former inline gate -- proven
    // by runGate's deep-equal no-op proof (lib/gsc/runGate.test.mjs).
    var gateDraftObj = { slug: gateDraftSlug, editor: editorName, created_at: new Date().toISOString(), body: result.body, game_slug: PRODUCING_GAME_SLUG };

    // ── MERGED CITATION REGISTRY, built ONCE here (BEFORE the gate) ──────────────
    // Step 3 needs the registry to validate recommendation premises, and the gate needs
    // the rec-findings -- so build the registry up here and reuse it at the verified_source
    // resolve below (identical registry, no rebuild, no change to cited_blocks resolution).
    // The store-row merge stays flag-gated (step 1); when OFF the registry is just the
    // [BN]/[YT] blocks and validateRecommendations sees no recommendations field -> [].
    var vsRegistry = buildBlockRegistry(rawData, PRODUCING_GAME_SLUG); // stamp external blocks with the producing game (game_slug boundary)
    if (storeRowCitationEnabled()) {
      getStoreRegistry(PRODUCING_GAME).forEach(function (v, k) { vsRegistry.set(k, v); });
    }
    // STEP 3 (gate premise-validation): each declared recommendation's premises must
    // RESOLVE in the registry (== verified by construction; provenance-null still passes).
    // [] when the flag is OFF (no recommendations field) -> gate byte-identical.
    var recFindings = validateRecommendations(result.recommendations, vsRegistry);

    // SHARED INSERT GATE (2026-09-24): gateDraftForInsert loads the FULL game-scoped store, runs
    // runGate, and decides over runGate's COMPLETE finding set (findings + unparseable + crossGame)
    // with recFindings folded in. It replaces the former inline block, which (RC-2) hand-rebuilt the
    // store as { entities, game_slug } -- DROPPING crossGameEntities so the cross-game stage no-op'd --
    // and (RC-3) re-decided from gateRes.findings ONLY, discarding crossGame + unparseable. Both let a
    // Marathon-contaminated Wardogs draft clear (2026-09-23). One function now = one decision; the
    // golden-corpus tests bypassed this call site, which is why they missed it. Store-load throw ->
    // fail-closed HELD inside the function (gateOut.storeThrew).
    var gateDecision;
    var gateOut = await gateDraftForInsert(supabase, gateDraftObj, {
      recFindings: recFindings,
      runDate: new Date().toISOString().slice(0, 10),
    });
    gateDecision = gateOut.decision;
    var gateRes = gateOut.gateRes; // null only on a store-load throw
    recFindings.forEach(function (f) {
      console.log('[gate]   UNSUPPORTED-RECOMMENDATION  "' + (f.claim_text || '') + '"  premises=' +
        JSON.stringify(f.supporting_block_ids) + '  ' + f.reason + '  (log-only on Marathon -- publishes)');
    });
    if (gateOut.storeThrew || (gateRes && gateRes.threw)) {
      // Store-load OR classifier/detector throw -> fail-closed HOLD (Marathon log-only still publishes).
      console.error('[gate] corroboration gate threw (' + PRODUCING_GAME_SLUG + '/' + gateMode + '): '
        + (gateOut.storeThrew ? 'store-load error' : 'classifier/detector error'));
    } else if (gateRes) {
      var gateContra = gateRes.findings.filter(function (f) { return f.class === 'CONTRADICTED'; });
      var gateUncorr = gateRes.findings.filter(function (f) { return f.class === 'UNCORROBORATED'; });
      // GAP METRIC in the [gate] line (Ruling 2): the live blindness measure on Marathon log-only.
      console.log('[gate] ' + editorName + ' (' + PRODUCING_GAME_SLUG + '/' + gateMode + ') draft "' + gateDraftSlug + '": '
        + gateContra.length + ' CONTRADICTED, ' + gateUncorr.length + ' UNCORROBORATED, '
        + gateRes.crossGame.length + ' CROSS_GAME_ENTITY, '
        + gateRes.corroborations.length + ' corroborated | stage1=' + gateRes.gap.stage1_hits
        + ' stage2_parsed=' + gateRes.gap.stage2_parsed + ' GAP=' + gateRes.gap.gap + ' unparseable');
      gateContra.forEach(function (f) {
        console.log('[gate]   CONTRADICTED  ' + f.entity + '.' + f.field + '  draft=' + JSON.stringify(f.claimed_value)
          + '  store=' + (f.store_display == null ? 'NULL' : JSON.stringify(f.store_display)));
      });
      gateUncorr.forEach(function (f) {
        console.log('[gate]   UNCORROBORATED  ' + f.entity + '.' + f.field + '  draft=' + JSON.stringify(f.claimed_value) + '  store=NULL (field unset)');
      });
      gateRes.unparseable.forEach(function (f) {
        console.log('[gate]   UNPARSEABLE  ' + f.entity + '  signal=' + f.signal + '  "' + f.verbatim + '"  (Stage-1 hit, Stage-2 could not parse -> golden-corpus/extractor to-do)');
      });
      gateRes.crossGame.forEach(function (f) {
        console.log('[gate]   CROSS_GAME_ENTITY  "' + f.entity + '" (from ' + f.source_game + ')  "' + f.verbatim + '"  (cross-game bleed -> fail-closed hold)');
      });
    }

    if (gateDecision.hold) {
      // PER-REASON breakdown (Ruling 5): UNCORROB resolves via verification throughput, UNPARSEABLE
      // via grammar work -- split so a lagging pipeline is visible (metrics query gate_findings).
      var hc = gateDecision.gate_findings || [];
      var nC = hc.filter(function (f) { return f.class === 'CONTRADICTED'; }).length;
      var nU = hc.filter(function (f) { return f.class === 'UNCORROBORATED'; }).length;
      var nP = hc.filter(function (f) { return f.class === 'UNPARSEABLE'; }).length;
      // Infra failure (store-load or classifier/detector throw) -> decideGate records a
      // GATE_INFRA_FAILURE marker instead of hold-class findings; report it as such.
      var gateInfra = hc.some(function (f) { return f.class === 'GATE_INFRA_FAILURE'; });
      console.error('[gate][HOLD] ' + PRODUCING_GAME_SLUG + ' HELD (gate_status=held) -- '
        + (gateInfra ? 'GATE-INFRA FAILURE (fail-closed hold)' : ('by-reason: ' + nC + ' CONTRADICTED, ' + nU + ' UNCORROBORATED, ' + nP + ' UNPARSEABLE'))
        + ' -- editor=' + editorName + ' headline="' + result.headline + '"');
    }

    var insertData = {
      headline: result.headline,
      body: result.body,
      editor: editorName,
      source: media.source,
      tags: result.tags || [],
      ce_score: 0,
      // Pre-publish gate (Phase 2a) is the SOLE source of these three. Marathon log-only ->
      // is_published:true / 'clear' always; DMZ fail-closed -> false / 'held' on a hold-class
      // finding OR a gate throw. No DMZ path reaches is_published:true without decideGate.
      is_published: gateDecision.is_published,
      gate_status: gateDecision.gate_status,
      gate_findings: gateDecision.gate_findings,
      slug: generateSlug(result.headline),
      thumbnail: media.thumbnail,
      source_url: media.source_url,
      // DMZ migration (step 3, batch B1): every insert path must set game_slug
      // explicitly. Hardcoded 'marathon' for now; becomes the cron's per-game
      // target when DMZ editorial starts. Required before the column DEFAULT is
      // dropped (batch B2) -- a forgotten game_slug then errors instead of
      // silently defaulting.
      game_slug: PRODUCING_GAME_SLUG,
    };

    // STEP 4 HELD-FOR-REVIEW: when the content model is ARMED (STORE_ROW_CITATION_ENABLED
    // on) the reasoning editor's (NEXUS) articles land UNPUBLISHED for human review
    // instead of auto-publishing. held = is_published=false + gate_status='clear' (the
    // admin-drafts DRAFT state: shown in GET /api/admin/drafts, published ONLY via POST
    // /api/admin/drafts/approve; NOT gate_status='held', which auto-releases). Overrides
    // the gate-driven values above. Flag OFF -> heldForReview false -> no override ->
    // byte-identical. See lib/content/heldForReview.js.
    // Per-game hold (FIX: Bodycam onboarding) OR the global flag+HELD_EDITORS path. A game with
    // editorial.holdForReview:true holds EVERY draft for operator review regardless of the flag.
    var heldForReview = heldForReviewAppliesForGame(editorName, storeRowCitationEnabled(), PRODUCING_GAME);
    if (heldForReview) {
      var hp = heldPublishState();
      insertData.is_published = hp.is_published;
      insertData.gate_status = hp.gate_status;
    }

    // DURABILITY GATE (output backstop). The input reroute/steer steers NEXUS off
    // churn, but if a stale-fast headline (patch-version reaction, current-meta /
    // tier snapshot) slips through WHILE the game is reset-restricted, force it HELD
    // so reset-invalidated churn can never auto-publish. Conservative: held (the
    // operator still sees + can approve it), never a silent drop -- and it stays
    // correct even if the editor later leaves HELD_EDITORS. No-op when the game is
    // not restricted or the headline is durable. See lib/content/durabilityGate.js.
    try {
      if (isResetRestricted(PRODUCING_GAME)) {
        var dcls = classifyDurability(insertData.headline, { game: PRODUCING_GAME_SLUG });
        if (dcls.class === 'stale_fast' && insertData.is_published !== false) {
          var hpD = heldPublishState();
          insertData.is_published = hpD.is_published;
          insertData.gate_status = hpD.gate_status;
          console.log('[durability] ' + editorName + ' headline held (reset-restricted, ' + dcls.reason + '): "' + insertData.headline + '"');
        }
      }
    } catch (dgErr) {
      console.log('[durability] output backstop skipped (non-fatal): ' + dgErr.message);
    }

    // FIX A: stamp patch_key on a draft produced under an ACTIVE patch cycle by a patch-COVERING
    // editor (one in editorsRequiringPatch -- it ran BECAUSE of the patch). If this draft lands
    // HELD-for-review, /api/admin/drafts/approve reads patch_key to mark the patch covered on
    // approval; the auto-published path marks it after allSettled below. Column-guarded: no-ops
    // cleanly until docs/migrations/2026-10-01-feed-items-patch-key.sql is run.
    try {
      if (regradeContext && regradeContext.patchActive && regradeContext.currentPatchKey
          && (PRODUCING_GAME.editorial.editorsRequiringPatch || []).indexOf(editorName) !== -1
          && await patchKeyColumnReady(supabase)) {
        insertData.patch_key = regradeContext.currentPatchKey;
      }
    } catch (pkErr) {
      console.log('[patch_covered] patch_key stamp skipped (non-fatal): ' + (pkErr && pkErr.message));
    }

    if (editorName === 'CIPHER') {
      insertData.source = 'INTEL';
      insertData.ce_score = result.ce_score || 0;
      insertData.thumbnail = null;
      insertData.source_url = null;
    }
    if (editorName === 'NEXUS') {
      insertData.ce_score = result.grid_pulse || 0;
      // Provenance: NEXUS is SOURCE-BOUND. The SOURCED ('Verified') tier is assigned BELOW, AFTER
      // verified_source is resolved, and ONLY when a real source chain exists -- never on a row that
      // resolved to honest-unknown (Brief 2e: no "Verified" badge without a source chain).
    }
    if (editorName === 'DEXTER') insertData.ce_score = result.ce_score || 0;
    if (editorName === 'GHOST') {
      insertData.source = 'REDDIT';
      insertData.ce_score = result.mood_score || 0;
      insertData.thumbnail = null;
      insertData.source_url = null;
    }
    if (editorName === 'MIRANDA') {
      insertData.source = 'GUIDE';
      insertData.ce_score = result.ce_score || 0;
      insertData.thumbnail = result.thumbnail || null;
      insertData.source_url = result.source_url || null;
    }

    // CREATOR SPOTLIGHT (June 8, 2026): if this article was produced from a
    // creator_spotlight directive, persist the VETTED creator_info + type onto
    // the article so the page can render Person/sameAs JSON-LD. We attach the
    // directive's own creator_info (human-vetted) rather than anything the LLM
    // returned, so the structured data can't be fabricated. Standard articles
    // leave these at their column defaults.
    //
    // SOURCE URL (June 9, 2026): carry the directive's reference URL onto the
    // article so the page can embed it (Twitch clip / YouTube) or link it
    // (anything else). This runs AFTER the per-editor branches above (which
    // null out source_url for GHOST/CIPHER), so for spotlights the directive
    // URL wins. The `source` label is set by URL type so the article page's
    // bottom source link isn't mislabeled (e.g. an X link wouldn't say
    // "YOUTUBE"). Embedding only shows the real video; it never lets the editor
    // describe clip contents, so the anti-fabrication guard is unaffected.
    if (directive && directive.directive_type === 'creator_spotlight') {
      insertData.directive_type = 'creator_spotlight';
      insertData.creator_info = directive.creator_info || {};
      if (directive.url) {
        insertData.source_url = directive.url;
        var durl = directive.url.toLowerCase();
        if (durl.includes('twitch.tv') || durl.includes('clips.twitch.tv')) {
          insertData.source = 'TWITCH';
        } else if (durl.includes('youtube.com') || durl.includes('youtu.be')) {
          insertData.source = 'YOUTUBE';
        } else if (durl.includes('x.com') || durl.includes('twitter.com')) {
          insertData.source = 'X';
        } else if (durl.includes('reddit.com')) {
          insertData.source = 'REDDIT';
        }
        // else: leave whatever the per-editor branch set (e.g. REDDIT for GHOST)
      }
    }

    // ── VERIFIED-SOURCE CAPTURE (select-resolve-audit) ─────────────────────────
    // `source`/`source_url` above are the TRIGGER (unchanged). verified_source records
    // where the FACTS came from: the editor SELECTED context-block ids (result.cited_blocks)
    // from a closed set; here we reconstruct the id -> {source, url} registry from rawData
    // via the SHARED blockId helper (so ids line up with what the formatters emitted) and
    // resolve MECHANICALLY -- the label and URL come from pipeline metadata, NEVER from LLM
    // output. Unknown ids are rejected + logged (mirrors the meta_update handler below);
    // empty or all-rejected -> null, FLAGGED as honest-unknown. Fail-open: any error -> null.
    try {
      // Reuse the merged registry built BEFORE the gate (identical map -- store rows
      // merged there only when the flag is on; [BN]/[YT] resolution unchanged either way).
      var vs = resolveCitedBlocks(result.cited_blocks, vsRegistry, PRODUCING_GAME_SLUG); // reject any cited block from another game (game_slug boundary)
      insertData.verified_source = vs.verified_source;         // null when nothing resolvable
      insertData.verified_source_url = vs.verified_source_url; // null; never invented
      if (vs.rejected.length) console.log('[CRON] ' + editorName + ' cited_blocks: REJECTED unknown id(s) ' + JSON.stringify(vs.rejected));
      if (vs.verified_source) console.log('[CRON][provenance] ' + editorName + ' verified_source=' + vs.verified_source + (vs.verified_source_url ? ' url=set' : ' url=null') + ' cited=' + vs.resolved.map(function(r){ return r.id; }).join(','));
      else console.log('[CRON][provenance] ' + editorName + ' verified_source=NULL (no fact-source cited/resolved) -- honest-unknown FLAG');
    } catch (e) {
      console.error('[CRON] verified_source capture threw (continuing, null): ' + (e && e.message));
      insertData.verified_source = null;
      insertData.verified_source_url = null;
    }

    // MIRANDA-WARDOGS ATTRIBUTED GROUNDING -> verified_source (caveat layer 2, Brief B).
    // A Wardogs weapon guide is grounded in COMMUNITY-ATTRIBUTED data (wardogs_ttk/ballistics),
    // which is NOT a cited-block, so resolveCitedBlocks above left verified_source null. Record
    // the attribution on the row from the grounding block's own SOURCE line, so the render layer
    // can auto-append the "attributed, not owner-verified" caveat REGARDLESS of the prose (the
    // structural guarantee). TIGHTLY SCOPED: only MIRANDA + wardogs + the wardogs attributed
    // grounding block was injected (directive._verifiedBlock carries the COMMUNITY-ATTRIBUTED
    // header). Wardogs NEXUS news (no attributed grounding) and Marathon (different game) never
    // enter this branch -- their resolveCitedBlocks verified_source is unchanged.
    if (editorName === 'MIRANDA' && PRODUCING_GAME_SLUG === 'wardogs'
        && directive && typeof directive._verifiedBlock === 'string'
        && directive._verifiedBlock.indexOf('COMMUNITY-ATTRIBUTED STATS') !== -1) {
      var wdSrc = directive._verifiedBlock.match(/\nSOURCE: ([^\n]+)\n/);
      if (wdSrc) {
        insertData.verified_source = wdSrc[1].trim();
        console.log('[CRON][provenance] MIRANDA/wardogs attributed grounding -> verified_source set from grounding block (caveat layer 2)');
      }
    }

    // SOURCED-TIER GATE (Brief 2e): the "Verified" badge (provenance_tier='sourced') is assigned
    // ONLY when this NEXUS row actually resolved a verified_source chain -- never on an honest-unknown
    // (verified_source=null) row. Ties the "Verified" tier strictly to a real source, no drift.
    // Column-guarded so it no-ops before the provenance_tier migration.
    if (editorName === 'NEXUS' && insertData.verified_source && await provenanceColumnReady(supabase)) {
      insertData.provenance_tier = 'sourced';
    }

    // NEXUS tier regrade WRITE -- gated on the per-game config flag (2026-09-24). Only a game WITH a
    // shell/weapon tier model (marathon: nexusTierRegrade) writes meta_tiers. A game without one
    // (wardogs/dmz/pubg-dednet/bodycam) NEVER writes tier rows -- this is what let a contaminated
    // wardogs run clobber Marathon shell rows via the onConflict:'name' upsert (2026-09-23).
    if (editorName === 'NEXUS' && PRODUCING_GAME.nexusTierRegrade && result.meta_update && Array.isArray(result.meta_update)) {
      if (!regradeContext.shouldRegrade) {
        console.log('[CRON] NEXUS tier regrade SKIPPED (last regrade: ' +
          (regradeContext.lastRegrade ? regradeContext.lastRegrade.toISOString() : 'never') +
          ', hasPatch: ' + regradeContext.hasPatch + ')');
      } else {
        console.log('[CRON] NEXUS tier regrade RUNNING (reason: ' +
          (regradeContext.hasPatch ? 'patch detected' : '24h elapsed') + ')');

        try {
          var [validWeaponsRes, validShellsRes] = await Promise.all([
            supabase.from('weapon_stats').select('*').eq('game_slug', PRODUCING_GAME_SLUG),
            supabase.from('shell_stats').select('name, ranked_tier_solo, ranked_tier_squad').eq('game_slug', PRODUCING_GAME_SLUG),
          ]);
          var weaponRows = validWeaponsRes.data || [];
          var validWeapons = new Map(weaponRows.map(function(w) { return [w.name.toLowerCase().trim(), w.name]; }));
          // DERIVED WEAPON TIERS (2026-08-28): the weapon tier is now COMPUTED from weapon_stats
          // by the transparent model (lib/weapons/tierModel.js), NOT authored by the NEXUS model.
          // This makes weapons consistent with shells (deriveShellTier) -- both formula-derived.
          // The model's item.tier for weapons is DISCARDED (like shells); item.note stays editorial.
          var derivedWeaponTiers = new Map(
            computeWeaponTiers(weaponRows).map(function(r) { return [r.name, r.tier]; })
          );
          var validShells = new Map((validShellsRes.data || []).map(function(s) { return [s.name.toLowerCase().trim(), s.name]; }));
          // Ranked tiers by canonical name -- the inputs to the shell-tier derivation.
          var shellRankedByName = new Map((validShellsRes.data || []).map(function(s) {
            return [s.name, { solo: s.ranked_tier_solo, squad: s.ranked_tier_squad }];
          }));

          var existingTierMap = new Map();
          var existingNoteMap = new Map();
          (regradeContext.currentTiers || []).forEach(function(t) {
            existingTierMap.set(t.name + ':' + t.type, t.tier);
            existingNoteMap.set(t.name + ':' + t.type, t.note || '');
          });
          var notesKept = 0; // stored notes kept over a different proposal from the model

          var metaRows = result.meta_update
            .filter(function(item) { return (item.type === 'weapon' || item.type === 'shell') && item.name; })
            .map(function(item) {
              var lookup = item.type === 'weapon' ? validWeapons : validShells;
              var canonicalName = lookup.get((item.name || '').toLowerCase().trim());
              if (!canonicalName) {
                console.log('[CRON] NEXUS meta_tiers: rejecting unknown ' + item.type + ' "' + item.name + '"');
                return null;
              }
              // SHELL tier is derived from shell_stats (deterministic); WEAPON tier is now derived
              // from weapon_stats by the transparent model (2026-08-28). BOTH discard the NEXUS
              // model's item.tier -- the split that had weapons model-authored while shells were
              // derived is resolved: both are formula-derived now. A weapon the model cannot rank
              // (no firepower data, e.g. an empty row) falls back to 'B' neutral, never editorial.
              var newTier;
              if (item.type === 'shell') {
                var sr = shellRankedByName.get(canonicalName) || {};
                newTier = deriveShellTier(sr.solo, sr.squad); // null when no basis
              } else {
                newTier = derivedWeaponTiers.get(canonicalName) || 'B'; // derived; 'B' if unrankable
              }
              var oldTier = existingTierMap.get(canonicalName + ':' + item.type);
              // A null tier (ungraded shell) has no trend to speak of -- keep it null
              // rather than letting computeTrend's !oldTier path emit 'stable'. This
              // keeps Rook/Sentinel consistent across cron runs instead of resurrecting
              // a 'stable' badge on a shell that is not on the ladder.
              var computedTrend = newTier == null ? null : computeTrend(newTier, oldTier);

              // A "no change" note never replaces a stored one. See lib/content/chooseNote.js.
              var previousNote = existingNoteMap.get(canonicalName + ':' + item.type) || '';
              var note = chooseNote(previousNote, item.note);
              if (previousNote && note === previousNote && note !== (item.note || '').trim()) notesKept++;

              return {
                // game_slug EXPLICIT (was relying on the meta_tiers DEFAULT 'marathon').
                // Phase 1 of the game_slug default-removal: every insert into the 16
                // defaulted tables now sets game_slug so the DEFAULT can be dropped and a
                // forgotten value ERRORS instead of silently becoming Marathon.
                game_slug: PRODUCING_GAME_SLUG,
                name: canonicalName,
                type: item.type,
                tier: newTier,
                trend: computedTrend,
                note: note,
                // ranked_note / ranked_tier_solo / ranked_tier_squad are NO LONGER
                // WRITTEN (2026-07-20, step 2 of the meta_tiers loop fix). They were
                // copies of shell_stats round-tripped through the NEXUS prompt, which
                // made meta_tiers read as an independent second witness when it was
                // not. Renders now read those fields from shell_stats (the source of
                // truth). Existing column values persist until step 4 nulls them.
                // holotag_tier removed 2026-07-20: meta_tiers.holotag_tier was 0 of 40
                // rows for its entire existence (the model never emitted a value).
                // The real data is shell_stats.holotag_tier_recommendation. Column
                // dropped by DDL after this lands. tier/trend/note stay (editorial).
                updated_at: new Date().toISOString(),
              };
            })
            .filter(function(row) { return row !== null; });

          if (metaRows.length > 0) {
            var { error: metaError } = await supabase
              .from('meta_tiers')
              .upsert(metaRows, { onConflict: 'name' });

            if (metaError) {
              console.log('[CRON] NEXUS meta_tiers upsert failed: ' + metaError.message);
            } else {
              var movers = metaRows.filter(function(r) { return r.trend !== 'stable'; });
              console.log('[CRON] NEXUS upserted meta_tiers: ' + metaRows.length + ' entries, ' + movers.length + ' movers, ' + notesKept + ' existing notes kept');
              notifyMetaUpdate(metaRows).catch(function(e) { console.log('[DISCORD] meta notify error: ' + e.message); });

              // Stage 3 seed (AI-quality roadmap #2/#3): append an immutable tier
              // snapshot ALONGSIDE the upsert, into the append-only history table,
              // so tier streak/churn history accrues (computed later, once enough
              // snapshots exist). The meta_tiers upsert above is unchanged. This is
              // purely additive capture and NON-FATAL: a snapshot failure can never
              // break the live regrade (the upsert has already committed).
              // Rows with no tier (a shell with no ranked basis, null since 2026-07-20) are SKIPPED:
              // meta_tier_snapshots.tier is NOT NULL, and one null row used to fail the whole batch
              // (no snapshots landed after 2026-07-19). See lib/content/tierSnapshots.js.
              try {
                var regradeId = new Date().toISOString();
                var snap = buildTierSnapshotRows(metaRows, PRODUCING_GAME_SLUG, regradeId);
                var skippedNote = snap.skipped.length ? ', skipped ' + snap.skipped.length + ' with no tier: ' + snap.skipped.join(', ') : '';
                if (snap.rows.length === 0) {
                  console.log('[CRON] tier-snapshot: nothing to append (regrade_id=' + regradeId + skippedNote + ')');
                } else {
                  var { error: snapErr } = await supabase.from('meta_tier_snapshots').insert(snap.rows);
                  if (snapErr) console.log('[CRON] tier-snapshot append failed (non-fatal): ' + snapErr.message + ' (code=' + snapErr.code + ', rows=' + snap.rows.length + skippedNote + ')');
                  else console.log('[CRON] tier-snapshot: appended ' + snap.rows.length + ' rows (regrade_id=' + regradeId + skippedNote + ')');
                }
              } catch (snapEx) {
                console.log('[CRON] tier-snapshot append error (non-fatal): ' + snapEx.message);
              }

              // (The tier-change context object built here previously fed the AI editor-comment
              // generator, which was fully removed in Brief 2d. Movers still drive the snapshot above.)
            }
          }
        } catch (metaErr) {
          console.log('[CRON] NEXUS meta_tiers error: ' + metaErr.message);
        }
      }
    }

    // ── FORWARD-ONLY PUBLISH GUARDS (no existing rows touched) ──
    // These run AFTER the NEXUS tier regrade above, so a skipped article never
    // costs the meta_tiers update; only the article publication is prevented.
    //
    // (1) Empty/near-empty body: never publish a thin/empty article as indexable.
    //     (The persist path previously only checked for a MISSING headline, so
    //     0-word bodies slipped through as is_published+noindex=false.)
    var bodyWords = wordCount(result.body);
    if (bodyWords < MIN_BODY_WORDS) {
      console.log('[CRON] ' + editorName + ' SKIP publish: body too short (' + bodyWords + ' words < ' + MIN_BODY_WORDS + ')');
      return { editor: editorName, success: false, error: 'body too short (' + bodyWords + ' words)' };
    }
    // (2) Exact-title collision vs this editor's RECENT published titles. The soft
    //     prompt no-repeat is proven insufficient on its own, so enforce at persist.
    //     MIRANDA reads its own last-12 (prompt.recentHeadlines from gatherMirandaData);
    //     the other four read the cron's last-8 map (rawData.recentHeadlines).
    var recentTitles = editorName === 'MIRANDA'
      ? (prompt && Array.isArray(prompt.recentHeadlines) ? prompt.recentHeadlines : [])
      : ((rawData.recentHeadlines && rawData.recentHeadlines[editorName]) || []);
    var newTitleNorm = normalizeTitle(result.headline);
    if (recentTitles.some(function(t) { return normalizeTitle(t) === newTitleNorm; })) {
      console.log('[CRON] ' + editorName + ' SKIP publish: duplicate title vs recent ("' + result.headline + '")');
      // A duplicate is a SKIP, not a generation failure: it must not count toward an outage/alert.
      return { editor: editorName, success: false, skipped: true, skipReason: 'dedup_duplicate', error: 'duplicate title vs recent' };
    }
    // (3) ROSTER-WIDE SEMANTIC DEDUP GATE (Layer 1: token-Jaccard vs the WHOLE surviving
    //     corpus). Replaces the former MIRANDA-only, own-history guard -- runs for EVERY
    //     editor now (MIRANDA is the first tenant; DEXTER/CIPHER/etc plug in with no rebuild).
    //     score>=0.7 & shared>=3 -> BLOCK; 0.5-0.7 -> a [DEDUP-REVIEW] log line, still publishes.
    //     Corpus + IDF are loaded ONCE per run (rawData.dedup) and shared across editors;
    //     rawData.dedup.sessionHeadlines accumulates this run's accepted headlines so a
    //     same-run sibling is caught. Fail-OPEN. LAYER 1 is lexical-overlap ONLY -- reworded
    //     synonyms (embeddings) and feature-differentiated patch dups (a patch-version key)
    //     are known gaps deferred to event-editor reopen; the proof showed event editors do
    //     NOT false-positive at 0.7, so no lane-class exemption is needed here.
    if (rawData.dedup && rawData.dedup.corpus) {
      try {
        var dg = findCorpusDuplicate(result.headline, rawData.dedup.corpus, rawData.dedup.idf, { sessionHeadlines: rawData.dedup.sessionHeadlines, overviewIndex: rawData.dedup.overviewIndex, entities: rawData.dedup.entities });
        if (dg.block && dg.reason === 'overview-bucket') {
          console.log('[DEDUP-BLOCK] ' + editorName + ' duplicate OVERVIEW for entity "' + dg.bucket +
            '" -- a live canonical overview exists ("' + dg.match.headline + '" [' + (dg.match.slug || 'same-run') +
            ']); new "' + result.headline + '" not published (builds/news/counters are exempt -- only reworded overviews are caught here)');
          return { editor: editorName, success: false, skipped: true, skipReason: 'dedup_duplicate', error: 'duplicate overview for entity ' + dg.bucket + ' vs ' + (dg.match.slug || 'same-run') };
        }
        if (dg.block) {
          console.log('[DEDUP-BLOCK] ' + editorName + ' near-duplicate vs surviving corpus (score ' +
            dg.match.score.toFixed(2) + ', ' + dg.match.shared + ' shared topic words) of "' +
            dg.match.headline + '" [' + (dg.match.slug || 'same-run') + '] -- new "' + result.headline + '" not published');
          return { editor: editorName, success: false, skipped: true, skipReason: 'dedup_duplicate', error: 'near-duplicate vs surviving corpus (' + (dg.match.slug || 'same-run') + ', score ' + dg.match.score.toFixed(2) + ')' };
        }
        if (dg.reviewFlag) {
          console.log('[DEDUP-REVIEW] ' + editorName + ' review-band near-dup (score ' +
            dg.match.score.toFixed(2) + ', ' + dg.match.shared + ' shared) vs "' + dg.match.headline +
            '" [' + (dg.match.slug || 'same-run') + '] -- new "' + result.headline + '" published (logged, not blocked)');
        }
      } catch (dgErr) {
        console.log('[DEDUP] gate error (non-fatal, publishing): ' + (dgErr && dgErr.message));
      }
    }
    // Record this accepted headline for same-run dedup BEFORE the next await, so the gate
    // check + this push stay atomic on the single JS thread (no interleave window). Passing
    // the gate is the bar (a later held/reject still counts -- conservative over-dedup).
    if (rawData.dedup && Array.isArray(rawData.dedup.sessionHeadlines)) {
      rawData.dedup.sessionHeadlines.push({ headline: result.headline, slug: null, editor: editorName });
    }

    // (4) COVERAGE SHADOW MODE -- ALL editors, LOG ONLY, never blocks. See the
    //     logCoverageShadow comment block above for what this measures and why it
    //     is deliberately fail-open. Awaited so the record is durably written
    //     before the function can be torn down, but its outcome is ignored: the
    //     insert below runs unconditionally.
    await logCoverageShadow(supabase, {
      source: 'cron',
      editor: editorName,
      gameSlug: PRODUCING_GAME_SLUG,
      headline: result.headline,
    });

    // (5) BODY INTEGRITY -- LOG ONLY at insert (2026-10-05). Never blocks and never changes
    //     insertData or the gate verdict: the insert below runs unconditionally. Blocking happens
    //     at approve / release / publish (lib/content/bodyIntegrity.js).
    var bodyIntegrity = checkBodyIntegrity({ headline: insertData.headline, body: insertData.body, gameSlug: insertData.game_slug });
    if (!bodyIntegrity.ok) {
      console.warn('[body-integrity] ' + editorName + ' (' + PRODUCING_GAME_SLUG + ', is_published=' + insertData.is_published + '): '
        + summarizeProblems(bodyIntegrity.problems));
    }

    var { data: feedItem, error } = await supabase.from('feed_items').insert(insertData).select().single();

    if (error) {
      return { editor: editorName, success: false, error: error.message };
    }

    // POST-INSERT, and only here: burn the keyword's cap and backfill the audit
    // row's feed_item_id. Every early return above (duplicate title :718,
    // near-duplicate evergreen :736, insert error :755) skips this, so a term is
    // never marked used by an article that did not publish. Fail-open; both writes
    // are audit and the article already exists.
    await finalizeKeywordMatch(supabase, framing, feedItem ? feedItem.id : null);

    // A HELD-FOR-REVIEW article is unpublished + awaiting human approval: do NOT broadcast it
    // to Discord -- that would surface an article no one has approved yet. Runs only for the
    // normal (published) path. (The AI editor-comment generator that also lived here was fully
    // removed in Brief 2d.)
    if (feedItem && !heldForReview) {
      if (editorName === 'MIRANDA') {
        notifyIntelFeed(feedItem, editorName).catch(function(e) { console.log('[DISCORD] intel notify error: ' + e.message); });
      }
      notifyRankedIntel(feedItem, editorName, PRODUCING_GAME).catch(function(e) { console.log('[DISCORD] ranked notify error: ' + e.message); });
    }

    if (heldForReview && feedItem) {
      console.log('[HELD-FOR-REVIEW] ' + editorName + ' feed_item ' + feedItem.id + ' "' + result.headline +
        '" -> is_published=false, gate_status=clear (admin-drafts DRAFT; approve at POST /api/admin/drafts/approve) -- comments + Discord suppressed, NOT auto-released');
    }

    return {
      editor: editorName,
      success: true,
      headline: result.headline,
      has_thumbnail: !!media.thumbnail,
      thumbnail: media.thumbnail,
      id: feedItem ? feedItem.id : null,
      heldForReview: !!heldForReview,
    };

  } catch (err) {
    return { editor: editorName, success: false, error: err.message };
  }
}

export async function GET(req) {
  // SECURITY (audit #2): FAIL-CLOSED cron auth guard. This route triggers PAID generation, so it
  // must not be publicly triggerable. The gate DENIES when CRON_SECRET is unset or blank (503) --
  // a misconfigured deploy now fails closed rather than exposing paid generation -- and otherwise
  // requires `Authorization: Bearer <CRON_SECRET>` (the header Vercel Cron sends automatically),
  // compared in constant time. Runs before any gather / LLM / DB / email work.
  const gate = authorizeCron(req, 'CRON');
  if (!gate.ok) return gate.response;

  // SERVICE KEY REQUIRED -- NO ANON FALLBACK.
  //
  // This previously read `SUPABASE_SERVICE_KEY || NEXT_PUBLIC_SUPABASE_ANON_KEY`.
  // That fallback turned a config error into INVISIBLE DATA LOSS: tables with RLS
  // enabled and no policies (coverage_registry, coverage_shadow) silently reject
  // anon writes, and the coverage shadow probe is deliberately fail-OPEN, so a
  // rejected insert logged "persist failed (non-fatal)" and the cycle carried on
  // looking healthy. A week later the table is empty and nothing ever alerted.
  //
  // Every write this route performs (directives, feed_items, meta_tiers,
  // meta_tier_snapshots, coverage_shadow) needs the service role. Nothing here
  // legitimately uses the anon client, so there is no reason to accept one.
  // Fail LOUDLY instead -- same discipline as the three standalone scripts, which
  // hard-exit when SUPABASE_SERVICE_KEY is unset.
  if (!process.env.SUPABASE_SERVICE_KEY) {
    console.error('[CRON] ABORT: SUPABASE_SERVICE_KEY is not set. Refusing to run on the anon key -- ' +
      'RLS-protected writes would be silently rejected. Set SUPABASE_SERVICE_KEY in the Vercel env.');
    return Response.json({ error: 'SUPABASE_SERVICE_KEY not configured' }, { status: 500 });
  }

  // PHASE D: per-game cron selection. Choose the producing game per REQUEST from the
  // ?game= param, reassigning the module-level PRODUCING_GAME (the closures below read
  // it). FAIL-CLOSED AUTHORIZATION: the param may only select a game that is generation-
  // active (editorial.generateNews via getGenerationGames()); a game the param names but
  // which is NOT generation-active is REFUSED (400) -- the param can NEVER turn on an
  // inactive game. No ?game= param -> the default first generation-active game (byte-
  // identical to the prior behavior). Both branches set the vars explicitly so a warm
  // lambda cannot leak a prior request's selection.
  var requestedGame = null;
  try { requestedGame = new URL(req.url).searchParams.get('game'); } catch (e) { requestedGame = null; }
  if (requestedGame) {
    if (GENERATION_SLUGS.indexOf(requestedGame) === -1) {
      console.warn('[CRON] Refused ?game=' + requestedGame + ' -- not generation-active. getGenerationGames()=' +
        JSON.stringify(GENERATION_SLUGS) + '. A game without editorial.generateNews cannot be produced by the param.');
      return Response.json({ error: 'game_not_generation_active', game: requestedGame, generationActive: GENERATION_SLUGS }, { status: 400 });
    }
    PRODUCING_GAME = getGameConfig(requestedGame);
  } else {
    PRODUCING_GAME = getGameConfig(GENERATION_SLUGS[0]); // default: unchanged from the prior behavior
  }
  PRODUCING_GAME_SLUG = PRODUCING_GAME.slug;

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
  );

  // Run-start stamp, taken BEFORE any generation: the keyword heartbeat counts
  // keyword_match_log rows written since this instant, so it reports THIS run
  // rather than a rolling window that could straddle two.
  const runStartedAt = new Date().toISOString();

  try {
    var prompts = await gatherAll(PRODUCING_GAME);
    var rawData = prompts._rawData || { youtubeVideos: [], twitchClips: [], xData: null, bungieNews: [] };

    var directiveMap = {};
    try {
      var nowIso = new Date().toISOString();
      var { data: directives } = await supabase
        .from('editor_directives')
        .select('id, editor, instruction, url, scheduled_for, directive_type, source_text, creator_info')
        .eq('status', 'pending')
        .or('scheduled_for.is.null,scheduled_for.lte.' + nowIso)
        .order('scheduled_for', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: true });

      (directives || []).forEach(function(d) {
        if (!directiveMap[d.editor]) directiveMap[d.editor] = d;
      });

      var directiveCount = Object.keys(directiveMap).length;
      if (directiveCount > 0) {
        console.log('[CRON] Directives due this cycle: ' + Object.entries(directiveMap).map(function(e) { return e[0]; }).join(', '));
      }
    } catch (dirErr) {
      console.log('[CRON] Directive fetch failed (non-fatal): ' + dirErr.message);
    }

    // Recent per-editor headlines (last 8) feed the angle no-repeat (headline ->
    // buildNoRepeatBlock) and the persist-time exact-title guard. The cross-cycle
    // source-video no-repeat that also read this query was removed with the media
    // strip (79a89d6), so the select now pulls only headline.
    var headlineResults = await Promise.all([
      supabase.from('feed_items').select('headline').eq('editor', 'CIPHER').eq('is_published', true).eq('game_slug', PRODUCING_GAME_SLUG).order('created_at', { ascending: false }).limit(8),
      supabase.from('feed_items').select('headline').eq('editor', 'NEXUS').eq('is_published', true).eq('game_slug', PRODUCING_GAME_SLUG).order('created_at', { ascending: false }).limit(8),
      supabase.from('feed_items').select('headline').eq('editor', 'DEXTER').eq('is_published', true).eq('game_slug', PRODUCING_GAME_SLUG).order('created_at', { ascending: false }).limit(8),
      supabase.from('feed_items').select('headline').eq('editor', 'GHOST').eq('is_published', true).eq('game_slug', PRODUCING_GAME_SLUG).order('created_at', { ascending: false }).limit(8),
    ]);

    var recentHeadlines = {
      CIPHER: (headlineResults[0].data || []).map(function(r) { return r.headline; }),
      NEXUS:  (headlineResults[1].data || []).map(function(r) { return r.headline; }),
      DEXTER: (headlineResults[2].data || []).map(function(r) { return r.headline; }),
      GHOST:  (headlineResults[3].data || []).map(function(r) { return r.headline; }),
    };

    // Expose the recent-title map to processEditor for the persist-time exact-title
    // guard (CIPHER/NEXUS/DEXTER/GHOST). MIRANDA is absent here on purpose -- it
    // carries its own last-12 titles on prompt.recentHeadlines (gatherMirandaData).
    rawData.recentHeadlines = recentHeadlines;

    var patchItems = (rawData.bungieNews || []).filter(function(n) { return n.is_patch_note; });
    var hasPatch = patchItems.length > 0;
    // Stable patch identity (2026-10-05): key = publish-time id; keys = [key, legacy title-prefix key].
    // Every marker/draft READ matches any of patchKeys.keys; every WRITE uses currentPatchKey (the new key).
    var patchNotesCfg = (PRODUCING_GAME.sources && PRODUCING_GAME.sources.patchNotes) || {};
    var patchKeys = patchKeysFor(patchItems, { appId: patchNotesCfg.appId });
    var currentPatchKey = patchKeys.key;

    // PREVIEW GUARD (Brief 517): a preview may still get an article, but it never drives a tier regrade.
    // With no preview in the feed, releasedItems === the patch items and nothing below changes.
    var previewSplit = splitPreviews(rawData.bungieNews, patchItems, patchNotesCfg.detection);
    var releasedItems = previewSplit.released;
    var regradeKeys = patchKeysFor(releasedItems, { appId: patchNotesCfg.appId });

    // FIX A (2026-10-01): PATCH-COVERAGE memory. hasPatch is recomputed every run from the feed +
    // a 48h window with NO memory of prior coverage, so a patch still inside that window re-forced
    // the override every cycle (the Wardogs 0.1.2 re-cover, 09-30 AND 10-01). Here we read the
    // game-agnostic 'patch_covered' site_events marker (written on publish/approve, below + in
    // /api/admin/drafts/approve) and derive patchActive = a patch that STILL NEEDS coverage this
    // cycle. patchActive (not hasPatch) now gates the priority-override injection AND whether a
    // covered patch is a reason for a patch-gated editor to run. hasPatch itself is UNCHANGED (it
    // still drives cron_runs.has_patch telemetry, the patch_regrade path, and Discord dedup). See
    // lib/content/patchCoverage.js. FAIL-CLOSED read (a DB error reads as covered -> suppress).
    // COVERED = a patch_covered marker OR an existing draft for this patch in ANY state (held / gate-held /
    // published / rejected) -- lib/content/patchCoverage.js isPatchCovered. FAIL-CLOSED.
    var patchAlreadyCovered = false;
    var patchCoveredBy = null;
    if (hasPatch) {
      var covered = await isPatchCovered(supabase, PRODUCING_GAME_SLUG, patchKeys.keys, { patchKeyColumn: await patchKeyColumnReady(supabase) });
      patchAlreadyCovered = covered.covered;
      patchCoveredBy = covered.by;
    }
    var patchActive = patchOverrideActive(hasPatch, patchAlreadyCovered);
    var articleItems = releasedItems.length > 0 ? releasedItems : patchItems;
    var patchBlock = patchActive ? buildPatchPriorityBlock(articleItems, PRODUCING_GAME, releasedItems.length === 0) : '';

    if (hasPatch) {
      console.log('[CRON] Patch detected: ' + patchItems.map(function(p) { return p.title; }).join(', ') +
        ' (patch_key="' + currentPatchKey + '", legacy_key="' + patchKeys.legacyKey + '", alreadyCovered=' + patchAlreadyCovered + (patchCoveredBy ? ' by ' + patchCoveredBy : '') + ', patchActive=' + patchActive + ')');
      if (patchAlreadyCovered) {
        console.log('[CRON] Patch "' + currentPatchKey + '" already covered -- NOT injecting the priority override; patch-gated editors will not run on this patch alone.');
      }
    }

    var patchAlreadyRegraded = false;
    if (releasedItems.length > 0) {
      try {
        // Game-scoped (site_events is shared); matches the new OR legacy key. THROWS on a read error.
        patchAlreadyRegraded = await siteEventMarkerExists(supabase, PRODUCING_GAME_SLUG, 'patch_regrade', regradeKeys.keys);
      } catch (pdErr) {
        // FAIL-CLOSED: on a read error, treat as ALREADY regraded so a transient
        // DB hiccup does not re-run the patch-triggered regrade. The 24h-timer
        // regrade path is unaffected.
        patchAlreadyRegraded = true;
        console.log('[CRON] patch_regrade dedup check failed -- failing CLOSED (treating as already regraded): ' + pdErr.message);
      }
    }
    var patchShouldTrigger = releasedItems.length > 0 && !patchAlreadyRegraded;
    if (hasPatch) {
      console.log('[CRON] Patch present: hasPatch=true, alreadyRegradedThisPatch=' + patchAlreadyRegraded + ', patchShouldTrigger=' + patchShouldTrigger);
    }

    var regradeContext = {
      hasPatch: hasPatch,
      patchShouldTrigger: patchShouldTrigger,
      shouldRegrade: patchShouldTrigger,
      lastRegrade: null,
      currentTiers: [],
      // FIX A: carried into processEditor so a patch-gated editor's draft produced under an ACTIVE
      // patch cycle is stamped with patch_key -- the signal /api/admin/drafts/approve reads to mark
      // the patch covered when a HELD draft is later approved.
      currentPatchKey: currentPatchKey,
      patchActive: patchActive,
    };

    if (!PRODUCING_GAME.nexusTierRegrade) {
      // No tier model for this game (config flag) -> NEXUS never regrades: skip the meta_tiers read
      // entirely (it was unfiltered + cross-game -- the 2026-09-23 leak) and force shouldRegrade false.
      regradeContext.shouldRegrade = false;
    } else {
    try {
      var { data: currentTiersData } = await supabase
        .from('meta_tiers')
        .select('name, type, tier, note, updated_at')
        .eq('game_slug', PRODUCING_GAME_SLUG)
        .order('type', { ascending: true })
        .order('name', { ascending: true });

      regradeContext.currentTiers = currentTiersData || [];

      if (regradeContext.currentTiers.length > 0) {
        var newestUpdate = regradeContext.currentTiers.reduce(function(max, t) {
          var ts = new Date(t.updated_at).getTime();
          return ts > max ? ts : max;
        }, 0);
        regradeContext.lastRegrade = new Date(newestUpdate);

        var hoursElapsed = (Date.now() - newestUpdate) / (1000 * 60 * 60);
        if (hoursElapsed >= 23) {
          regradeContext.shouldRegrade = true;
        }
        console.log('[CRON] NEXUS regrade gate: hoursElapsed=' + hoursElapsed.toFixed(1) +
          ', hasPatch=' + hasPatch + ', patchShouldTrigger=' + patchShouldTrigger + ', shouldRegrade=' + regradeContext.shouldRegrade);
      } else {
        regradeContext.shouldRegrade = true;
        console.log('[CRON] NEXUS regrade gate: no existing tiers, forcing regrade');
      }
    } catch (tierErr) {
      console.log('[CRON] NEXUS regrade gate check failed (defaulting to regrade): ' + tierErr.message);
      regradeContext.shouldRegrade = true;
    }

    // PREVIEW GUARD: runs last, so neither the 23h timer nor the fallbacks above can override it. Only a real
    // patch that has not been regraded yet may regrade while the newest patch-style post is a preview.
    if (previewSplit.newestIsPreview && !regradeContext.patchShouldTrigger) {
      regradeContext.shouldRegrade = false;
      console.log('[CRON] NEXUS tier regrade BLOCKED: the newest official patch-style post is a preview, not a live patch (' +
        previewSplit.previews.map(function(p) { return p.title; }).join(', ') + ')');
    }

    if (regradeContext.patchShouldTrigger) {
      try {
        await supabase.from('site_events').insert({ game_slug: PRODUCING_GAME_SLUG, event_name: 'patch_regrade', event_data: { patch_key: regradeKeys.key, title: (releasedItems[0] && releasedItems[0].title) || null } });
        console.log('[CRON] Recorded patch_regrade marker for patch_key="' + regradeKeys.key + '" -- this patch will not re-trigger regrade again');
      } catch (prErr) {
        console.log('[CRON] Failed to record patch_regrade marker (non-fatal): ' + prErr.message);
      }
    }
    } // end: nexusTierRegrade-gated read + patch marker

    // Only a tier-model game gets a CURRENT TIER STATE block in the NEXUS prompt (config flag);
    // others get '' (no-op append) so no cross-game tier rows can enter the prompt.
    var currentTierBlock = PRODUCING_GAME.nexusTierRegrade
      ? buildCurrentTierStateBlock(regradeContext.currentTiers, regradeContext.shouldRegrade)
      : '';

    // Historical-context block (AI-quality roadmap #2/#3, Stage 2): background
    // awareness/texture for the meta + build editors. Read once; non-fatal
    // (missing blob -> '' -> nothing injected). Wired into NEXUS/DEXTER/CIPHER
    // only (GHOST/MIRANDA skipped). Appended at the per-editor block layer so
    // fetchGameContext stays byte-identical.
    var historicalBlock = '';
    try {
      historicalBlock = formatHistoricalContextBlock(await fetchHistoricalContext(PRODUCING_GAME, supabase));
    } catch (hErr) {
      console.log('[CRON] historical-context fetch failed (non-fatal): ' + hErr.message);
    }

    if (typeof prompts.CIPHER === 'string') {
      if (directiveMap['CIPHER']) prompts.CIPHER += buildDirectiveBlock(directiveMap['CIPHER']);
      else {
        prompts.CIPHER += buildNoRepeatBlock(recentHeadlines.CIPHER);
        if (patchActive) prompts.CIPHER += patchBlock; // FIX A: only inject when the patch still needs coverage
      }
      prompts.CIPHER += historicalBlock;
    }

    if (typeof prompts.NEXUS === 'string') {
      // PREVIEW GUARD: a regrade may only use what is live, so preview text leaves the prompt first.
      if (regradeContext.shouldRegrade) prompts.NEXUS = withoutPreviewText(prompts.NEXUS, previewSplit.previews);
      // DURABILITY GATE (input side). NEXUS = "Meta & News", the cron's churn
      // source: a detected patch injects a "cover this patch, priority over all"
      // override (the 1.1.9.1-style snapshots) and a directive-less cycle lets it
      // self-select current-meta. While the producing game is inside a RESET WINDOW
      // (editorial.resetDate within RESET_WINDOW_DAYS -- Marathon pre-Oct-6), REROUTE
      // the patch topic to durable-only and STEER the self-select toward durable,
      // so NEXUS keeps its GOOD output (sourced announcements, mechanics explainers
      // -- the Symbiosis-delay + Black Market pieces) but stops minting churn that
      // the reset would invalidate anyway. NOT restricted (other games, or after the
      // reset auto-lifts) -> byte-identical to before. See lib/content/durabilityGate.js.
      var nexusRestricted = isResetRestricted(PRODUCING_GAME);
      if (patchActive) { // FIX A: an already-covered patch no longer re-forces the NEXUS override
        var nexusPatchBlock = nexusRestricted ? buildDurablePatchBlock(articleItems, PRODUCING_GAME) : patchBlock;
        prompts.NEXUS = nexusPatchBlock + '\n\n' + prompts.NEXUS;
      }
      prompts.NEXUS += currentTierBlock;
      if (directiveMap['NEXUS']) {
        prompts.NEXUS += buildDirectiveBlock(directiveMap['NEXUS']);
      } else {
        prompts.NEXUS += buildNoRepeatBlock(recentHeadlines.NEXUS);
        if (nexusRestricted) prompts.NEXUS += buildDurabilitySelfSelectBlock(PRODUCING_GAME);
      }
      prompts.NEXUS += historicalBlock;
    }

    // -- QUEUE-DRIVEN ASSIGNMENT -- 2-ARM (content pipeline step 2) --
    // Selects the top-priority queued content_candidate, runs the assignment gate, and on
    // a PASS ASSIGNS it to MIRANDA via a synthesized directive-ROW OBJECT (the seam
    // buildMirandaPrompt consumes) GROUNDED with the entity's verified stat block. A HUMAN
    // MIRANDA directive always wins (never overwritten); gap/reinforce -> self-select
    // fallback (NEXUS's real path ABOVE is byte-untouched -- this never assigns to
    // prompts.NEXUS). The candidate is NOT marked done here; the write-back is coupled to
    // ACTUAL generation (after allSettled), so a single queued candidate yields at most one
    // guide per cycle. Fully guarded: can never break the cron. Option A (queue-preferred).
    // See docs/CONTENT_PIPELINE_ARCHITECTURE.md step 2.
    var queueAssignObserve = null;
    try {
      // 2-ARM ASSIGNMENT with a GATE SCAN. Walk the top-N queued candidates in priority order
      // and assign the FIRST that PASSES the gate to MIRANDA (grounded, held-for-review). A top
      // candidate the gate REINFORCEs (already covered elsewhere in the corpus -- e.g. a weapon
      // NEXUS wrote about) or GAPs is SKIPPED, not jammed on. THE BUG THIS FIXES: the old top-1
      // selection stuck on a reinforce head forever, so MIRANDA never got a directive, fell into
      // self-select, collided with the corpus, and FAILED every run (no feed_item since 2026-09-01).
      // A HUMAN MIRANDA directive still always wins. The candidate is NOT marked done here -- the
      // write-back is coupled to ACTUAL generation (after allSettled), so a skip/frozen/failed run
      // leaves the queue untouched.
      var queued = await selectQueuedCandidates(supabase, PRODUCING_GAME_SLUG, 15);
      if (!queued.length) {
        console.log('[QUEUE-ASSIGN-LOG] no queued candidate for ' + PRODUCING_GAME_SLUG + ' -- nothing to assign');
      } else {
        var chosen = null, chosenGate = null, skipped = [];
        for (var qi = 0; qi < queued.length; qi++) {
          var cand = queued[qi];
          var g = await runAssignmentGate(
            { game_slug: cand.game_slug, entity: cand.entity, facet: cand.facet },
            supabase, PRODUCING_GAME
          );
          if (g.decision === 'pass') { chosen = cand; chosenGate = g; break; }
          skipped.push(cand.entity + '[p' + cand.priority + ']=' + g.decision);
        }
        if (skipped.length) {
          console.log('[QUEUE-ASSIGN] skipped ' + skipped.length + ' non-pass candidate(s): ' + skipped.join(', ') +
            ' (already-covered/reinforce or gap -- moved past, not jamming the queue)');
        }
        var mirandaConfigured = (PRODUCING_GAME.editorial.editors || []).indexOf('MIRANDA') !== -1;
        var humanMiranda = !!directiveMap['MIRANDA'];   // human directive always wins
        var assigned = false;
        if (!chosen) {
          console.log('[QUEUE-ASSIGN] no PASS candidate in the top ' + queued.length + ' queued -> MIRANDA self-selects this cycle');
        } else if (humanMiranda) {
          console.log('[QUEUE-ASSIGN] PASS candidate entity="' + chosen.entity + '" facet=' + chosen.facet +
            ' priority=' + chosen.priority + ' -> NOT assigned (human MIRANDA directive already present)');
        } else {
          // GROUNDING: inject the entity's verified stat block so MIRANDA writes FROM ground truth,
          // not the topic name alone. Null (no verified row) -> block omitted, non-fatal.
          var vBlock = await fetchVerifiedStatBlock(supabase, PRODUCING_GAME_SLUG, chosen.entity, chosen.facet);
          directiveMap['MIRANDA'] = buildCandidateDirectiveObject(chosen, vBlock);
          assigned = true;
          console.log('[QUEUE-ASSIGN] 2-ARM: candidate entity="' + chosen.entity + '" facet=' + chosen.facet +
            ' priority=' + chosen.priority + ' decision=pass -> ASSIGNED to MIRANDA (grounding=' +
            (vBlock ? 'verified-stats-injected' : 'NO-VERIFIED-ROW') + ')' +
            (mirandaConfigured ? '' : ' [MIRANDA FROZEN: not in roster -> will NOT generate; candidate stays queued]'));
        }
        queueAssignObserve = chosen
          ? { entity: chosen.entity, facet: chosen.facet, priority: chosen.priority, decision: 'pass', assigned: assigned, skipped: skipped.length }
          : { entity: null, decision: 'none-pass', assigned: false, skipped: skipped.length };
      }
    } catch (qErr) {
      console.log('[QUEUE-ASSIGN-LOG] observe pass failed (non-fatal): ' + (qErr && qErr.message));
    }

    if (typeof prompts.DEXTER === 'string') {
      if (directiveMap['DEXTER']) prompts.DEXTER += buildDirectiveBlock(directiveMap['DEXTER']);
      else {
        prompts.DEXTER += buildNoRepeatBlock(recentHeadlines.DEXTER);
        if (patchActive) prompts.DEXTER += patchBlock; // FIX A: only inject when the patch still needs coverage
      }
      prompts.DEXTER += historicalBlock;
    }

    if (typeof prompts.GHOST === 'string') {
      if (directiveMap['GHOST']) prompts.GHOST += buildDirectiveBlock(directiveMap['GHOST']);
      else {
        prompts.GHOST += buildNoRepeatBlock(recentHeadlines.GHOST);
        if (patchActive) prompts.GHOST += patchBlock; // FIX A: only inject when the patch still needs coverage
      }
    }

    if (directiveMap['MIRANDA'] && prompts.MIRANDA && typeof prompts.MIRANDA === 'object') {
      prompts.MIRANDA._directive = directiveMap['MIRANDA'];
    }

    if (hasPatch) {
      // FAIL-CLOSED dedup with marker-FIRST ordering: record the patch_discord
      // marker BEFORE notifying, and only notify once the marker write has
      // succeeded. This guarantees at most one alert per patch_key even if the
      // marker insert fails, and a transient read/write error skips the alert
      // rather than re-sending. Missing one alert beats spamming every 12h.
      var patchNotifyClaimed = false;
      try {
        // Game-scoped; matches the new OR legacy key, so a RETITLED post (same publish-time key) is not
        // re-announced. THROWS on a read error -> the catch below fails CLOSED (no send).
        var alreadyNotified = await siteEventMarkerExists(supabase, PRODUCING_GAME_SLUG, 'patch_discord', patchKeys.keys);

        if (alreadyNotified) {
          console.log('[CRON] This patch already notified (patch_key="' + currentPatchKey + '") -- skipping Discord');
        } else {
          await supabase.from('site_events').insert({ game_slug: PRODUCING_GAME_SLUG, event_name: 'patch_discord', event_data: { patch_key: currentPatchKey, title: (patchItems[0] && patchItems[0].title) || null } });
          patchNotifyClaimed = true;
          console.log('[CRON] Patch Discord marker recorded for patch_key="' + currentPatchKey + '"');
        }
      } catch (patchErr) {
        console.log('[CRON] Patch dedup/marker step failed -- failing CLOSED (NOT sending, to avoid duplicates): ' + patchErr.message);
      }

      if (patchNotifyClaimed) {
        notifyPatchNotes(rawData.bungieNews).catch(function(e) {
          console.log('[DISCORD] patch notify error: ' + e.message);
        });
        console.log('[CRON] Patch Discord notification sent for patch_key="' + currentPatchKey + '"');
      }
    }

    // Editor roster + order from per-game config (the cost lever): a game can
    // launch with a subset / different cadence.
    //
    // ── ARTICLE FREEZE (adopted strategy, implemented 2026-07-16) ────────────
    // Two layers, both driven by lib/games/<game>.js editorial (see the long
    // WHY comment there):
    //   1. UNCONDITIONALLY OFF -- simply absent from `editors`. Marathon dropped
    //      MIRANDA (near-duplicate evergreen minting; 139 articles noindexed
    //      across the consolidation project) and GHOST. Nothing here to check:
    //      they are not in the array, so they never run.
    //   2. GATED TO PATCH CYCLES -- listed in `editorsRequiringPatch`. Marathon
    //      gates CIPHER/NEXUS/DEXTER: they run ONLY when this cycle detected a
    //      patch, so same-day patch coverage survives (the patch-priority prompt
    //      block below is written for exactly these three) while the daily
    //      evergreen churn stops.
    // VANTAGE is unaffected -- it is not on this cron (separate path:
    // /api/network-editor, draft-only + human-gated).
    //
    // `|| []` keeps this a NO-OP for any game without the field (e.g. DMZ):
    // empty list -> nothing is gated -> the roster passes through unchanged.
    //
    // KNOWN GAP: `hasPatch` is bungieNews filtered by `is_patch_note`, which is
    // (versionRe || keywords) && fresh<=48h. That is PATCH-NOTE-SHAPED news, not
    // ALL official news -- a dev blog with no patch vocabulary will NOT open the
    // gate. If that bites, widen the condition here to any fresh bungieNews item.
    //
    // REVERSAL: delete this filter block + restore
    //   var editors = PRODUCING_GAME.editorial.editors.map(...)
    // and re-add GHOST/MIRANDA to the config array.
    var editorsRequiringPatch = PRODUCING_GAME.editorial.editorsRequiringPatch || [];
    // Per-editor skip reasons (2026-09-28): why each dropped editor was NOT attempted, so the alert can
    // tell a legitimate freeze (patch_frozen / self_select_no_directive) from an unexplained zero, and
    // so cron_runs.skip_reasons records it. Populated in the two return-false branches below.
    var skipReasons = {};
    var activeRoster = PRODUCING_GAME.editorial.editors.filter(function (name) {
      // MIRANDA SELF-SELECT GATE (2026-09-18). If MIRANDA has NO directive this cycle -- no queued
      // candidate passed the assignment gate above AND no human directive -- she would fall into her
      // DEFAULT prompt (buildMirandaPrompt with no _directive) = self-select. That default prompt is
      // Marathon-hardcoded (editorCore.js:1093/1095/1123/1127), so for a game NOT configured for
      // self-select we SKIP her cleanly (produce nothing) rather than emit an ungrounded, Marathon-
      // contaminated topic (proven root cause: the wardogs "Triage Shell Guide"). Marathon sets
      // editorial.allowSelfSelect=true -> byte-identical (never skipped here). The GROUNDED path
      // (directiveMap['MIRANDA'] set by a passing candidate or a human) is unaffected -- she runs.
      // NEXUS + all other editors are unaffected. This is a clean roster-filter skip (a no-op like
      // the patch-freeze below), NOT an error/outage.
      if (name === 'MIRANDA' && !directiveMap['MIRANDA'] && PRODUCING_GAME.editorial.allowSelfSelect !== true) {
        console.log('[CRON] SKIP MIRANDA -- no passing candidate this cycle and "' + PRODUCING_GAME_SLUG +
          '" is grounded-candidates-only (editorial.allowSelfSelect not set). Producing nothing rather than a self-selected ungrounded/Marathon-flavored topic.');
        skipReasons[name] = 'self_select_no_directive';
        return false;
      }
      // Patch-gate decision (FIX A): not-gated -> run; patch-gated + no patch -> patch_frozen
      // (unchanged); patch-gated + patch ALREADY COVERED -> patch_already_covered, UNLESS a human
      // directive gives a separate reason to run (a covered patch is never the SOLE reason). See
      // lib/content/patchCoverage.js patchGatedRunDecision.
      var pgd = patchGatedRunDecision({
        editorName: name,
        editorsRequiringPatch: editorsRequiringPatch,
        hasPatch: hasPatch,
        patchAlreadyCovered: patchAlreadyCovered,
        hasHumanDirective: !!directiveMap[name],
      });
      if (!pgd.run) {
        if (pgd.skipReason === 'patch_already_covered') {
          console.log('[CRON] SKIP ' + name + ' -- patch "' + currentPatchKey + '" already covered this window (not re-running a patch-gated editor on an already-covered patch)');
        } else {
          console.log('[CRON] FREEZE: skipping ' + name + ' -- gated to patch cycles and no patch detected this cycle');
        }
        skipReasons[name] = pgd.skipReason;
        return false;
      }
      return true;
    });
    if (activeRoster.length === 0) {
      console.log('[CRON] FREEZE: no editors active this cycle (roster=' +
        PRODUCING_GAME.editorial.editors.join(',') + ', hasPatch=' + hasPatch + ')');
    }
    var editors = activeRoster.map(function (name) {
      return { name: name, prompt: prompts[name] };
    });

    // Load the surviving-corpus dedup gate ONCE per run (shared across every editor this
    // cycle) + a same-run accumulator. Skipped on a frozen cycle (no editors). Fail-open: if
    // the read fails, rawData.dedup stays unset and processEditor's gate simply no-ops.
    if (editors.length > 0) {
      try {
        var dedupLoaded = await loadSurvivorCorpus(supabase, PRODUCING_GAME_SLUG);
        rawData.dedup = { corpus: dedupLoaded.corpus, idf: dedupLoaded.idf, overviewIndex: dedupLoaded.overviewIndex, entities: dedupLoaded.entities, sessionHeadlines: [] };
        console.log('[DEDUP] loaded ' + dedupLoaded.corpus.length + ' surviving ' + PRODUCING_GAME_SLUG + ' headlines for the roster-wide gate');
      } catch (dedupLoadErr) {
        console.log('[DEDUP] corpus load failed (non-fatal, gate disabled this run): ' + (dedupLoadErr && dedupLoadErr.message));
      }
    }

    var settledResults = await Promise.allSettled(
      editors.map(function(e) { return processEditor(e.name, e.prompt, rawData, supabase, regradeContext, directiveMap[e.name]); })
    );

    var results = settledResults.map(function(s, idx) {
      if (s.status === 'fulfilled') return s.value;
      return { editor: editors[idx].name, success: false, error: s.reason?.message || 'Unhandled rejection' };
    });

    for (var i = 0; i < results.length; i++) {
      var r = results[i];
      var rDir = directiveMap[r.editor];
      // Human editor_directives row -> mark consumed (it has a real .id). A synthetic 2-arm
      // candidate directive has NO .id (it carries _candidateId instead), so it is skipped here.
      if (r.success && rDir && rDir.id) {
        try {
          await supabase
            .from('editor_directives')
            .update({ status: 'consumed', consumed_at: new Date().toISOString() })
            .eq('id', rDir.id);
          console.log('[CRON] Directive consumed for ' + r.editor + ': ' + rDir.instruction.slice(0, 60));
        } catch (consumeErr) {
          console.log('[CRON] Failed to mark directive consumed: ' + consumeErr.message);
        }
      }
      // 2-ARM WRITE-BACK: a synthetic candidate directive (has _candidateId, no .id) marks its
      // content_candidate DONE -- but ONLY now that its editor ACTUALLY generated (r.success).
      // Coupled to generation, NOT assignment: a frozen or failed editor never reaches here, so
      // the candidate correctly stays queued. assigned_editor records who consumed it.
      if (r.success && rDir && rDir._candidateId) {
        try {
          await supabase
            .from('content_candidate')
            .update({ status: 'done', assigned_editor: r.editor, updated_at: new Date().toISOString() })
            .eq('id', rDir._candidateId);
          console.log('[QUEUE-ASSIGN] 2-ARM write-back: candidate ' + rDir._candidateId + ' -> status=done (' + r.editor + ' generated)');
        } catch (wbErr) {
          console.log('[QUEUE-ASSIGN] 2-ARM write-back failed (non-fatal): ' + wbErr.message);
        }
      }
    }

    // FIX A: MARK THE PATCH COVERED. Only when the patch was ACTIVE this cycle (not already
    // covered) and a patch-COVERING editor (editorsRequiringPatch) actually PUBLISHED a live
    // article (success + NOT held-for-review). A held draft does NOT mark covered here -- its
    // marker is written by /api/admin/drafts/approve on approval. Game-agnostic + OUTSIDE the
    // nexusTierRegrade block, so every generation game inherits it. Non-fatal.
    if (patchActive && currentPatchKey) {
      var patchCoveringPublished = results.some(function (r) {
        return r && r.success && !r.heldForReview && editorsRequiringPatch.indexOf(r.editor) !== -1;
      });
      if (patchCoveringPublished) {
        await markPatchCovered(supabase, PRODUCING_GAME_SLUG, currentPatchKey, {
          via: 'cron',
          title: (patchItems[0] && patchItems[0].title) || null,
        }, patchKeys.keys);
      }
    }

    // FIX A / dedup-alert: fold per-editor DEDUP SKIPS (and any future result-level skip) into the
    // skipReasons map so (a) cron_runs.skip_reasons records them and (b) the alert context sees them.
    // A dedup rejection is a SKIP, not a generation FAILURE -- it must not drive an outage/alert.
    results.forEach(function (r) {
      if (r && r.skipped && r.skipReason && !skipReasons[r.editor]) skipReasons[r.editor] = r.skipReason;
    });

    // ── ASSIGNMENT GATE -- LOG-ONLY PASS (content pipeline, increment 1) ──────
    // Reads QUEUED content_candidate rows and LOGS what the pre-generation gate
    // WOULD decide (pass / would-reinforce / would-gap). It writes NOTHING and
    // feeds NOTHING into generation -- it runs ALONGSIDE the untouched NEXUS
    // self-select path above, exactly like the pre-publish gate shipped log-only
    // first. Fully guarded: it can never break the cron. See
    // docs/CONTENT_PIPELINE_ARCHITECTURE.md build-order step 1.
    var gateLogSummary = null;
    try {
      gateLogSummary = await runGateLogPass(supabase, PRODUCING_GAME);
    } catch (gateLogErr) {
      console.log('[CRON] assignment-gate log pass failed (non-fatal): ' + (gateLogErr && gateLogErr.message));
    }

    var succeeded = results.filter(function(r) { return r.success; }).length;
    var skippedCount = results.filter(function(r) { return r && r.skipped; }).length;
    var directivesUsed = results.filter(function(r) { return r.success && directiveMap[r.editor]; }).length;

    // Per-editor failure reasons (Phase 1 observability) -- captured from the same results
    // the alert reads, so "which editor failed and WHY" is PERSISTED (cron_runs.failure_reasons)
    // instead of console-only. null when nothing failed. recordCronRun degrades gracefully if
    // the migration adding the column has not run yet. DEDUP SKIPS are EXCLUDED here -- a
    // duplicate is a skip (recorded in skip_reasons), not a failure.
    var failureReasons = results.filter(function(r) { return !r.success && !r.skipped; })
      .map(function(r) { return { editor: r.editor, reason: String(r.error || 'unknown').slice(0, 300) }; });
    var failureReasonsPayload = failureReasons.length ? failureReasons : null;

    // End-of-run safety-net alert. Inert until Resend env is provisioned. Wrapped so
    // an alert failure can never affect the generation that just completed.
    //
    // The FREEZE CONTEXT is passed so a DESIGNED zero can be told apart from a FAILED
    // one. Before this, `results === []` (the freeze emptying the roster) produced the
    // same "0 articles generated" email as "every editor threw", so the alert fired on
    // every frozen cycle and a real failure was indistinguishable from the daily false
    // alarm. All four values are already in scope here -- no plumbing, just passing
    // what the freeze block above (activeRoster/editorsRequiringPatch/hasPatch) knows.
    // Decision table + suppression rules: lib/cronOutcomeDecision.mjs.
    var alertOutcome = null;
    try {
      alertOutcome = await sendCronFailureAlert(results, {
        configuredRoster: PRODUCING_GAME.editorial.editors,
        patchGated: editorsRequiringPatch,
        activeRoster: activeRoster,
        hasPatch: hasPatch,
        skipReasons: skipReasons,
      });
    } catch (alertErr) {
      console.log('[CRON] alert dispatch error (non-fatal): ' + alertErr.message);
    }

    // PERSISTED PROOF-OF-LIFE. One cron_runs row on EVERY path -- this is the
    // success/frozen path (a frozen cycle falls through to here, it does not return
    // early), the catch below covers the error path. Records has_patch so a patch
    // detector that silently breaks becomes visible IN DATA: the alert now suppresses
    // on hasPatch=false, so without this column a broken detector and a genuinely
    // quiet week are indistinguishable. See lib/cronRunLog.js -- never throws, and
    // does NOT close the dead-cron gap (a watchdog cannot live inside the process it
    // watches; this only makes absence queryable).
    await recordCronRun(supabase, {
      route: '/api/cron',
      game_slug: PRODUCING_GAME_SLUG, // Phase D: stamp the ACTUAL produced game, not hardcoded marathon
      kind: (alertOutcome && alertOutcome.kind) || 'unknown',
      status: 'ok',
      has_patch: hasPatch,
      editors_configured: PRODUCING_GAME.editorial.editors.length,
      editors_attempted: results.length,
      editors_succeeded: succeeded,
      // DEDUP SKIPS are not failures: editors_failed counts only genuine failures.
      editors_failed: results.length - succeeded - skippedCount,
      alert_sent: !!(alertOutcome && alertOutcome.sent),
      articles_published: succeeded,
      failure_reasons: failureReasonsPayload,
      skip_reasons: Object.keys(skipReasons).length ? skipReasons : null,
      started_at: runStartedAt,
    });

    // DAILY DRAFTS DIGEST + DURABLE-DRAFT HEARTBEAT (Phase 1, Brief 2). Read-only: counts
    // held-for-review drafts (network-wide, grouped by game) and how long since this game's
    // DURABLE (daily/evergreen) producer last shipped, then sends the digest via the shared
    // fail-safe sendOpsAlert (email + Discord ops) -- a daily login trigger + proof-of-life,
    // escalating to an ALARM when the durable producer has gone quiet past the threshold
    // (silent-death visibility). "durable editors" = roster minus patch-gated, so NEXUS's
    // patch-day drafts cannot mask MIRANDA's silence. emitDraftsDigest NEVER throws, so this
    // can neither block nor crash the cron. This success-path send is also the end-to-end
    // proof the ops channel delivers.
    var durableEditors = (PRODUCING_GAME.editorial.editors || []).filter(function (e) {
      return editorsRequiringPatch.indexOf(e) === -1;
    });
    await emitDraftsDigest(supabase, {
      producingGameSlug: PRODUCING_GAME_SLUG,
      durableEditors: durableEditors,
      run: { kind: (alertOutcome && alertOutcome.kind) || 'unknown', succeeded: succeeded, attempted: results.length, published: succeeded },
    });

    // Historical-context precompute (AI-quality roadmap #2/#3, Stage 1): refresh
    // the compressed coverage-pattern blob for this game AFTER publishing, so it
    // reflects through the just-published cycle for the NEXT run. Self-catching +
    // non-fatal. NOTHING reads the blob yet (editor wiring is Stage 2) -> zero
    // effect on generated output this stage.
    await precomputeHistoricalContext(PRODUCING_GAME, supabase);

    // Internal AI-quality measurement (roadmap measurement layer): snapshot the
    // objective verification/currency metrics each cycle. Pure SQL/code, NO LLM,
    // non-fatal, internal-only -- nothing consumes it yet -> zero output change.
    await precomputeQualityMetrics(PRODUCING_GAME, supabase);

    // KEYWORD HEARTBEAT -- emitted EVERY run, including runs with zero matches.
    // This is the ONLY channel that separates a BROKEN keyword store from a QUIET
    // one: (e)'s error paths write no keyword_match_log row, so silence in that
    // table is ambiguous by construction. `store=reachable(N)` proves the lookup
    // path works; `store=UNREACHABLE` is said out loud on the run that noticed,
    // rather than discovered months later. Seeding keyword_targets is gated on
    // this line existing. Never throws; a heartbeat cannot fail a cron run.
    var keywordHb = await emitKeywordHeartbeat(supabase, PRODUCING_GAME_SLUG, {
      articles: results.length,
      since: runStartedAt,
    });

    // GSC PAGE-LEVEL DAILY PULL (phase 4). Placed HERE deliberately:
    //  - OUTSIDE the freeze branch -- search-performance collection is unrelated to
    //    editorial generation, so it runs even when the freeze skips every editor (a
    //    frozen cycle falls through to this sequence, it does not return early).
    //  - LATE (after generation + publish) -- a slow external pull must not delay
    //    article generation, the cron's primary job. The tradeoff (a generation THROW
    //    would skip that day's pull, since the catch returns early) is acceptable
    //    because the window is a trailing ~5 days: tomorrow's overlapping pull re-covers
    //    any skipped day, and the upsert is idempotent. A missed day self-heals.
    //  - FAIL-OPEN, wrapped: runDailyGscPull never throws, and this try/catch contains
    //    it a second time, so a GSC outage cannot break the generation cron.
    // MULTI-GAME DE-DUP (2026-09-17): both GSC pulls are NETWORK-WIDE (whole-property,
    // no game arg) -- with a 2nd per-game cron (e.g. ?game=wardogs) they would run
    // 2x/day for the same property. Guard them to the PRIMARY generation game only
    // (GENERATION_SLUGS[0] = the default game = marathon, stable GAMES insertion order),
    // so the property GSC pull happens exactly ONCE/day regardless of how many game crons
    // fire. Marathon (primary) still runs both pulls -> Marathon behavior UNCHANGED. A
    // secondary game's cron skips them (logged). precompute + the keyword heartbeat above
    // stay PER-GAME (correct -- they are game-scoped).
    var isPrimaryGscRunner = (PRODUCING_GAME_SLUG === GENERATION_SLUGS[0]);
    var gscPull = null;
    var gscQueryPull = null;
    if (!isPrimaryGscRunner) {
      console.log('[gsc] skipped network-wide GSC pulls on secondary game "' + PRODUCING_GAME_SLUG + '" -- runs once/day on primary "' + GENERATION_SLUGS[0] + '"');
    } else {
      try {
        gscPull = await runDailyGscPull(supabase);
      } catch (gscErr) {
        console.error('[gsc] daily pull dispatch error (contained, non-fatal): ' + gscErr.message);
      }

      // GSC QUERY-LEVEL PULL (Consumer B, v8 step 4). Same placement rationale as the
      // page pull -- outside the freeze branch, late, fail-open, self-healing. Feeds the
      // keyword review surface, NOT the editor (nothing here enters a prompt).
      try {
        gscQueryPull = await runQueryGscPull(supabase);
      } catch (gscErr) {
        console.error('[gsc] query pull dispatch error (contained, non-fatal): ' + gscErr.message);
      }
    }

    // GSC URL Inspection (Consumer C) moved OFF the generation cron to its own dedicated
    // route (app/api/cron/inspect) -- its chunked fire fits a 60s ceiling; the old ~50-min
    // pull here was killed at 60s and wrote nothing. See lib/gsc/inspectionRun.js.

    return Response.json({
      success: true,
      timestamp: new Date().toISOString(),
      summary: succeeded + ' published, ' + (results.length - succeeded) + ' skipped',
      // Surfaced in the response, not just the logs: Vercel shows this body in the
      // cron invocation detail, so the heartbeat is visible without log spelunking.
      keyword: keywordHb.line,
      gsc: gscPull
        ? (gscPull.ok
            ? (gscPull.isReconciliation ? 'reconcile ' : '') + 'ok: ' + gscPull.rowsWritten +
              ' rows, newest ' + gscPull.newestDateReturned + (gscPull.stalled ? ' [STALL]' : '')
            : 'error: ' + gscPull.reason)
        : 'dispatch-error',
      gsc_query: gscQueryPull
        ? (gscQueryPull.ok
            ? (gscQueryPull.isReconciliation ? 'reconcile ' : '') + 'ok: ' + gscQueryPull.rowsWritten +
              ' rows, newest ' + gscQueryPull.newestDateReturned + (gscQueryPull.stalled ? ' [STALL]' : '')
            : 'error: ' + gscQueryPull.reason)
        : 'dispatch-error',
      directives_consumed: directivesUsed,
      patch_detected: hasPatch,
      nexus_tier_regrade: regradeContext.shouldRegrade,
      // Assignment-gate LOG-ONLY pass summary (increment 1): what the gate WOULD
      // decide over queued candidates. Nothing was acted on. See runGateLogPass.
      assignment_gate: gateLogSummary,
      // Queue-driven assignment 2-OBSERVE (step 2, log-only): the top queued
      // candidate + what it WOULD assign/decide. Nothing generated or written. See
      // the [QUEUE-ASSIGN-LOG] lines. NEXUS self-select ran unchanged.
      queue_assign_observe: queueAssignObserve,
      results: results,
      tweet: 'Auto-posting disabled -- post manually via @Cybernetic87250',
    });

  } catch (error) {
    // ERROR PATH proof-of-life. A run that threw is still a run that HAPPENED, and it
    // is the case a reader most needs recorded -- otherwise a crashing cron looks
    // identical to a cron that never fired. `var` hoisting makes the counters readable
    // here even when the throw happened before they were assigned (they read as
    // undefined -> recorded as null, which is honest).
    //
    // THROW ALARM (Phase 1 observability): a run that THREW previously recorded a
    // cron_runs row but sent NO alert -- a crashed cron looked identical to a healthy one
    // in the inbox. Now it alerts on BOTH channels via the shared fail-safe helper. Wrapped
    // so the alarm can never mask the original error or block the proof-of-life write below.
    var throwAlarm = { emailSent: false, discordSent: false };
    try {
      throwAlarm = await sendOpsAlert({
        subject: '[CyberneticPunks] Cron: run THREW (' + PRODUCING_GAME_SLUG + ')',
        body: 'The /api/cron run threw before completing -- no editors finished this cycle.\n\n'
          + 'game: ' + PRODUCING_GAME_SLUG + '\n'
          + 'error: ' + (error && error.message ? error.message : String(error)) + '\n\n'
          + '(Recorded as cron_runs kind=error. This is the crash path, distinct from a '
          + 'total_outage where editors ran but all failed.)',
      });
    } catch (alarmErr) {
      console.log('[CRON] throw-alarm dispatch error (non-fatal): ' + (alarmErr && alarmErr.message));
    }

    await recordCronRun(supabase, {
      route: '/api/cron',
      game_slug: PRODUCING_GAME_SLUG, // Phase D: stamp the ACTUAL produced game, not hardcoded marathon
      kind: 'error',
      status: 'error',
      has_patch: typeof hasPatch === 'boolean' ? hasPatch : null,
      editors_configured: (PRODUCING_GAME && PRODUCING_GAME.editorial && PRODUCING_GAME.editorial.editors)
        ? PRODUCING_GAME.editorial.editors.length : null,
      editors_attempted: Array.isArray(results) ? results.length : null,
      editors_succeeded: null,
      editors_failed: null,
      alert_sent: !!(throwAlarm.emailSent || throwAlarm.discordSent),
      articles_published: null,
      error: error.message,
      started_at: runStartedAt,
    });
    return Response.json({ error: error.message }, { status: 500 });
  }
}