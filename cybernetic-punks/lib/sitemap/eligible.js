// lib/sitemap/eligible.js
// The ONE eligible-set computation, shared by all three child sitemaps. Returns a
// flat array of { url, game, type, lastmod?, changeFrequency, priority }. Each child
// route is eligibleSet.filter(partition) (see lib/sitemap/partition.js) -- the
// children are FILTERS over this one set, never separate queries, so they cannot drift.
//
// This is a faithful port of the eligibility + priority/changefreq logic from the
// former app/sitemap.js, with two deliberate changes carried from the upgrade spec:
//   (1) LASTMOD DISCIPLINE, applied UNIVERSALLY: a lastmod is the content's real
//       updated_at (via toISOWithPTOffset) or it is OMITTED. NEVER new Date(). The
//       old file kept this rule for hubs (maxUpdatedAt -> null -> omit) but still had
//       `updated_at ? ... : new Date()` fallbacks on detail rows and `new Date()` on
//       guide categories -- latent false-freshness. Those fallbacks are dropped here;
//       a row with no updated_at omits its lastmod (changefreq still carries the signal).
//   (2) ARTICLE lastmod = updated_at, NOT created_at (Gap 3): an edited article now
//       signals recrawl. A lastmod that ignores edits is as dishonest as a faked one.
//
// game tags: 'marathon' | 'dmz'. type tags: 'static' | 'hub' | 'shell' | 'weapon' |
// 'unique' | 'map' | 'modslot' | 'matchup' | 'guide' | 'intel' | 'dmz-article' |
// 'dmz-section' | 'dmz-entity'. The partition keys on (game, type==='intel').

import { assertPartition, applyLastmodFloor } from '@/lib/sitemap/partition';
import { supabase } from '@/lib/supabase';
import { toISOWithPTOffset } from '@/lib/formatDate';
import { entitySlugFor } from '@/lib/coverage';
import { dmz } from '@/lib/games/dmz';
import { wardogs } from '@/lib/games/wardogs';
import { shippedTypeHubs } from '@/lib/wardogs/loadoutHubs';
import { pubgDednet } from '@/lib/games/pubg-dednet';
import { sectionForArticle } from '@/lib/games/articleSection';
import { bodycam, bodycamSectionForArticle } from '@/lib/games/bodycam';
import { getIndexableGames } from '@/lib/games';
import { DMZ_ENTITIES, DMZ_ENTITY_KEYS, fetchDmzSlugs } from '@/lib/dmz/entities';
import { entityDetailIndexable } from '@/lib/games/entityDepth';
import { fetchIndexableBuildEntries } from '@/lib/dmz/weaponBuilds';
import { fetchDmzWeaponSlugs } from '@/lib/dmz/weaponsData';
import { WEAPONS_HUB } from '@/lib/dmz/weapons';
import { camosDateIfLater } from '@/lib/dmz/weaponCamos';
import { sectionHasContent } from '@/lib/dmz/sections';
import { CONTENT_CHANGED as BOUNTIES_CONTENT_CHANGED } from '@/lib/dmz/bounties';
import { CONTENT_CHANGED as BOSSES_CONTENT_CHANGED } from '@/lib/dmz/bosses';
import { dmzPageLastmod } from '@/lib/dmz/sitemapLastmod';
import { sectionHasContent as wardogsSectionHasContent } from '@/lib/wardogs/sections';
import { RESPAWN_OBSERVED_SLUG, respawnDateIfLater } from '@/lib/wardogs/respawnObserved';
import { sectionHasContent as dednetSectionHasContent } from '@/lib/pubg-dednet/sections';
import { sectionHasContent as bodycamSectionHasContent } from '@/components/game/GameSectionPage';
import { hasSlotPage, newestUpdatedAt, normalizeModRows, slotToSlug } from '@/lib/mods';
import { SHELLS as MATCHUP_SHELLS, shellToSlug as matchupSlug, MATCHUP_VERIFIED_DATE } from '@/lib/matchups';
import { hasShellGuide } from '@/lib/shellGuides';
import { CONTENT_CHANGED as VAULT_BREAKER_CONTENT_CHANGED } from '@/lib/vaultBreaker';
import { NIGHTFALL_CONTENT_CHANGED, PVE_CONTENT_CHANGED } from '@/lib/marathon/pageDates';
import { CONTENT_CHANGED as DEATHMATCH_CONTENT_CHANGED } from '@/lib/marathon/deathmatch';

const BASE = 'https://cyberneticpunks.com';
const M = 'marathon', D = 'dmz', W = 'wardogs', PD = 'pubg-dednet', BC = 'bodycam';

// Route go-live floor for the MIGRATED Marathon namespace. On 2026-08-20 the entire
// /marathon/* tree was moved there from bare top-level paths (/cradle, /shells,
// /weapons/*, /intel/*, ...) in the route migration STAGES 1-4 -- commits 2345670,
// c359f9e, e873e8c, 4291eb4, all 2026-08-20 PT; HANDOFF "route migration COMPLETE"
// 2026-08-20 (see also docs/HANDOFF.md:264 "route migration STAGE 2, c359f9e, 2026-08-20").
// Before that day each page answered at a DIFFERENT url, so a content updated_at older than
// the migration -- or, for a static tool page, NO date at all -- tells crawlers the CURRENT
// url is older than the day it went live (or gives them no freshness signal), which is
// exactly what left Google holding the pre-migration /cradle as canonical. The floor is
// max()'d in per url (never replaces a newer real date) and applies ONLY to /marathon/*
// (the migrated namespace); the homepage, network pages (/about, /join) and every other
// game keep their current url from birth and are untouched. NEVER now()/build time.
const MARATHON_MIGRATION_GOLIVE = '2026-08-20';

// EXCLUDED from the floor: continuously-live /marathon/* pages that must keep making NO
// freshness claim. These are DB-driven / real-time (a game landing, the meta + sitrep + intel
// hubs, live status + player-count) -- stamping a fixed past 2026-08-20 on an hourly page would
// UNDERSTATE its freshness and can reduce crawl rate, whereas an absent lastmod claims nothing
// (they still carry changefreq daily/hourly). EXACT-url match: the /marathon/intel HUB stays
// dateless, but every /marathon/intel/<slug> ARTICLE is still floored. (cradle is deliberately
// NOT here -- it is a static tool page whose real change is real but has no data-date source;
// see docs/HANDOFF.md.)
const MARATHON_LIVE_DATELESS = new Set([
  BASE + '/marathon',
  BASE + '/marathon/meta',
  BASE + '/marathon/sitrep',
  BASE + '/marathon/status',
  BASE + '/marathon/player-count',
  BASE + '/marathon/intel',
]);

const ALL_GUIDE_CATEGORIES = [
  'shells', 'weapons', 'mods', 'extraction', 'ranked',
  'beginner', 'progression', 'maps', 'stealth', 'squad',
  'solo', 'holotag', 'endgame', 'pvp', 'support', 'cryo-archive',
];
const FALLBACK_SHELL_SLUGS = ['assassin', 'destroyer', 'recon', 'rook', 'thief', 'triage', 'vandal'];

// A real content date -> ISO string, or undefined (OMIT). Never new Date().
function lm(u) { return u ? toISOWithPTOffset(u) : undefined; }
// Newest updated_at across rows, or null (-> the hub omits its lastmod).
function maxUpdatedAt(rows) {
  let best = null;
  for (const r of rows || []) { const u = r && r.updated_at; if (!u) continue; if (best === null || u > best) best = u; }
  return best;
}

export async function computeEligible() {
  const out = [];
  const add = (url, game, type, lastmod, changeFrequency, priority) =>
    out.push({ url, game, type, lastmod, changeFrequency, priority });

  // ── STATIC (Marathon/network; game='marathon', type='static') ──────────────
  // (b) DB-driven -> no lastmod; (a/c) fact-dated -> a literal 'YYYY-MM-DD' string.
  const STATS_UPDATED = '2026-11-10',
        LEADERBOARD_UPDATED = '2026-11-10', JOIN_UPDATED = '2026-07-20';
  const mvd = typeof MATCHUP_VERIFIED_DATE === 'string' ? MATCHUP_VERIFIED_DATE : lm(MATCHUP_VERIFIED_DATE);
  // Vault Breaker: the page's last content change (lib/vaultBreaker.js CONTENT_CHANGED, also its dateModified).
  const facts = typeof VAULT_BREAKER_CONTENT_CHANGED === 'string' ? VAULT_BREAKER_CONTENT_CHANGED : lm(VAULT_BREAKER_CONTENT_CHANGED);
  const staticPages = [
    [BASE, undefined, 'daily', 1.0],
    [BASE + '/marathon', undefined, 'daily', 0.95],
    [BASE + '/marathon/meta', undefined, 'hourly', 0.95],
    [BASE + '/marathon/sitrep', undefined, 'hourly', 0.95],
    [BASE + '/marathon/factions', undefined, 'daily', 0.9],
    [BASE + '/marathon/ranked', undefined, 'daily', 0.9],
    [BASE + '/marathon/advisor', undefined, 'daily', 0.9],
    [BASE + '/marathon/cradle', undefined, 'daily', 0.9],
    [BASE + '/marathon/intel', undefined, 'hourly', 0.9],
    [BASE + '/marathon/matchups', mvd, 'weekly', 0.85],
    [BASE + '/marathon/modes/vault-breaker', facts, 'daily', 0.9],
    [BASE + '/marathon/modes/deathmatch', DEATHMATCH_CONTENT_CHANGED, 'daily', 0.9], // Deathmatch Beta mode page (Brief 539); last content change (lib/marathon/deathmatch.js)
    [BASE + '/marathon/nightfall', NIGHTFALL_CONTENT_CHANGED, 'daily', 0.9], // Nightfall Refresh schedule hub (Oct 6 - Dec 7); last content change (lib/marathon/pageDates.js)
    [BASE + '/marathon/pve', PVE_CONTENT_CHANGED, 'daily', 0.9], // pre-launch PvE hub -- indexed early for the Dec 8 search wave; last content change (lib/marathon/pageDates.js)
    [BASE + '/marathon/rising', undefined, 'daily', 0.8],
    [BASE + '/marathon/creators', undefined, 'weekly', 0.7],
    [BASE + '/marathon/stats', STATS_UPDATED, 'weekly', 0.75],
    [BASE + '/marathon/leaderboard', LEADERBOARD_UPDATED, 'daily', 0.75],
    [BASE + '/marathon/status', undefined, 'hourly', 0.7],
    [BASE + '/marathon/player-count', undefined, 'hourly', 0.8],
    [BASE + '/about', undefined, 'monthly', 0.6],
    [BASE + '/history', undefined, 'yearly', 0.5], // network history page (dateless; content is historical/stable) -> partitions to sitemap-marathon-entities.xml like /about

    [BASE + '/marathon/intel/cipher', undefined, 'daily', 0.7],
    [BASE + '/marathon/intel/nexus', undefined, 'daily', 0.7],
    [BASE + '/marathon/intel/dexter', undefined, 'daily', 0.7],
    [BASE + '/marathon/intel/ghost', undefined, 'daily', 0.7],
    [BASE + '/marathon/intel/miranda', undefined, 'daily', 0.7],
    [BASE + '/marathon/guides', undefined, 'weekly', 0.65],
    [BASE + '/join', JOIN_UPDATED, 'monthly', 0.5],
  ];
  staticPages.forEach(([url, lastmod, cf, pr]) => add(url, M, 'static', lastmod, cf, pr));

  // hub lastmods, collected from the SAME rows the detail URLs are built from.
  const hubLastMod = { shells: null, weapons: null, uniques: null, maps: null, mods: null };
  let shellQueryOk = false;

  // ── SHELLS + guides/shells (type='shell') ──────────────────────────────────
  try {
    const { data: shells } = await supabase.from('shell_stats').select('name, updated_at').eq('game_slug', M).order('name');
    hubLastMod.shells = maxUpdatedAt(shells);
    if (shells && shells.length > 0) {
      shellQueryOk = true;
      shells.forEach((s) => {
        const slug = s.name.toLowerCase();
        add(BASE + '/marathon/shells/' + slug, M, 'shell', lm(s.updated_at), 'weekly', 0.75);
        if (hasShellGuide(slug)) add(BASE + '/marathon/guides/shells/' + slug, M, 'shell', lm(s.updated_at), 'weekly', 0.7);
      });
    }
  } catch (err) { console.error('[sitemap] shell fetch threw:', err); }
  // Fallback shells ONLY if the DB read yielded nothing (build-time resilience).
  if (!shellQueryOk) {
    FALLBACK_SHELL_SLUGS.forEach((slug) => {
      add(BASE + '/marathon/shells/' + slug, M, 'shell', undefined, 'weekly', 0.75);
      if (hasShellGuide(slug)) add(BASE + '/marathon/guides/shells/' + slug, M, 'shell', undefined, 'weekly', 0.7);
    });
  }

  // ── WEAPONS (type='weapon') ────────────────────────────────────────────────
  try {
    const { data: weapons } = await supabase.from('weapon_stats').select('name, updated_at').eq('game_slug', M).order('name');
    hubLastMod.weapons = maxUpdatedAt(weapons);
    (weapons || []).forEach((w) => add(BASE + '/marathon/weapons/' + entitySlugFor('weapon', w.name), M, 'weapon', lm(w.updated_at), 'weekly', 0.75));
  } catch (err) { console.error('[sitemap] weapon fetch threw:', err); }

  // ── UNIQUES (type='unique') ────────────────────────────────────────────────
  try {
    const { data: uniques } = await supabase.from('unique_weapons').select('slug, updated_at').eq('game_slug', M).order('slug');
    hubLastMod.uniques = maxUpdatedAt(uniques);
    (uniques || []).filter((u) => u.slug).forEach((u) => add(BASE + '/marathon/uniques/' + u.slug, M, 'unique', lm(u.updated_at), 'weekly', 0.75));
  } catch (err) { console.error('[sitemap] unique fetch threw:', err); }

  // ── BUILD PAGES (goal-neutral canonicals; type='build') ─────────────────────
  // The /tools/build/[shell] canonical build pages (route slice A1). Only INDEXABLE +
  // GENERATED rows (is_indexable=true AND build_json present) -- the same serving predicate
  // the route 404s on. type='build' is marathon non-intel, so it lands in the entities
  // child automatically (partition keys on intel-vs-not; no partition change needed).
  // lastmod = updated_at -- the freshness stamp the A5 regeneration hook bumps on regen.
  // Read FAILED (error set, or a network reject) -> THROW. A silent build-URL truncation is
  // SEO damage: a deployed sitemap missing indexable pages. Throwing fails the sitemap at
  // BUILD-time (loud, so a broken sitemap never ships); at REQUEST-time revalidation
  // (revalidate:3600) Next serves the last-good cached sitemap -- the exact posture the
  // assertPartition throw below already relies on. A GENUINE empty result (error null, data
  // []) simply emits no build URLs, which is fine. error-vs-empty, NOT zero-vs-nonzero.
  const { data: builds, error: buildsErr } = await supabase.from('build_pages')
    .select('slug, shell, weapon_slug, updated_at').eq('game_slug', M).is('goal', null)
    .eq('is_indexable', true).not('build_json', 'is', null).order('slug');
  if (buildsErr) throw new Error('[sitemap] build_pages read failed: ' + buildsErr.message);
  // Canonical hub -> /tools/build/[shell]; weapon variant (A2) -> /tools/build/[shell]/[weapon].
  (builds || []).forEach((b) => {
    const url = b.weapon_slug ? BASE + '/marathon/tools/build/' + b.shell + '/' + b.weapon_slug : BASE + '/marathon/tools/build/' + b.shell;
    add(url, M, 'build', lm(b.updated_at), 'weekly', 0.8);
  });

  // ── MAPS (verified marathon only; type='map') ──────────────────────────────
  try {
    const { data: maps } = await supabase.from('game_maps').select('slug, updated_at').eq('game_slug', M).eq('verified', true).order('slug');
    hubLastMod.maps = maxUpdatedAt(maps);
    (maps || []).forEach((m) => add(BASE + '/marathon/maps/' + m.slug, M, 'map', lm(m.updated_at), 'weekly', 0.8));
  } catch (err) { console.error('[sitemap] map fetch threw:', err); }

  // ── MOD SLOT pages (type='modslot') ────────────────────────────────────────
  try {
    const { data: modRows } = await supabase.from('mod_stats').select('name, slot_type, updated_at').eq('game_slug', M);
    hubLastMod.mods = maxUpdatedAt(modRows);
    if (modRows && modRows.length > 0) {
      const bySlot = {};
      for (const m of normalizeModRows(modRows)) { if (!hasSlotPage(m.slot_type)) continue; (bySlot[m.slot_type] = bySlot[m.slot_type] || []).push(m); }
      Object.keys(bySlot).forEach((slot) => add(BASE + '/marathon/mods/' + slotToSlug(slot), M, 'modslot', lm(newestUpdatedAt(bySlot[slot])), 'weekly', 0.8));
    }
  } catch (err) { console.error('[sitemap] mod slot fetch threw:', err); }

  // ── MATCHUP per-shell pages (allowlist = lib/matchups SHELLS; type='matchup') ─
  try {
    const { data: matchupRows } = await supabase.from('shell_stats').select('name, updated_at').eq('game_slug', M);
    const updatedByName = {};
    (matchupRows || []).forEach((r) => { updatedByName[r.name] = r.updated_at; });
    MATCHUP_SHELLS.forEach((name) => add(BASE + '/marathon/matchups/' + matchupSlug(name), M, 'matchup', lm(updatedByName[name]), 'weekly', 0.8));
  } catch (err) { console.error('[sitemap] matchup fetch threw:', err); }

  // ── INTEL articles (the maintenance health meter; type='intel') + guide cats ─
  // Rule (unchanged): published, indexable (noindex=false), marathon. Paginated.
  // lastmod = updated_at (Gap 3, now live): feed_items.updated_at is maintained by a
  // BEFORE-UPDATE content-column trigger (headline/body/thumbnail/tags), so an EDITED
  // article now signals recrawl. created_at is the fallback (updated_at is backfilled +
  // column-defaulted, so it should never be null).
  try {
    let rows = [], from = 0;
    for (;;) {
      const { data: batch, error } = await supabase.from('feed_items')
        .select('slug, created_at, updated_at, tags')
        .eq('is_published', true).eq('game_slug', M).eq('noindex', false)
        .order('created_at', { ascending: false }).range(from, from + 999);
      if (error) { console.error('[sitemap] feed_items batch error:', error.message); break; }
      rows = rows.concat(batch || []);
      if (!batch || batch.length < 1000) break;
      from += 1000;
    }
    rows.forEach((r) => add(BASE + '/marathon/intel/' + r.slug, M, 'intel', lm(r.updated_at || r.created_at), 'monthly', 0.6));
    // guide categories with >=1 tagged article (type='guide'; lastmod OMITTED --
    // a category page's content changes when articles are (re)tagged, no honest date).
    const withContent = new Set();
    rows.forEach((r) => (r.tags || []).forEach((t) => { if (ALL_GUIDE_CATEGORIES.includes(t)) withContent.add(t); }));
    ALL_GUIDE_CATEGORIES.filter((s) => withContent.has(s)).forEach((slug) =>
      add(BASE + '/marathon/guides/' + slug, M, 'guide', undefined, 'weekly', 0.65));
  } catch (err) { console.error('[sitemap] feed_items fetch threw:', err); }

  // ── ENTITY HUBS (dated from their rows via hubLastMod; type='hub') ──────────
  [['/marathon/shells', hubLastMod.shells, 'daily', 0.85], ['/marathon/weapons', hubLastMod.weapons, 'daily', 0.85],
   ['/marathon/mods', hubLastMod.mods, 'weekly', 0.85], ['/marathon/uniques', hubLastMod.uniques, 'weekly', 0.85],
   ['/marathon/maps', hubLastMod.maps, 'weekly', 0.85]].forEach(([route, max, cf, pr]) =>
    add(BASE + route, M, 'hub', lm(max), cf, pr));

  // ── DMZ (game='dmz'), gated on the INDEXABILITY axis, all content-gated ─────
  // Membership tracks indexability, NOT generation (Stage 3): getIndexableGames() is the
  // dedicated indexability enumerator. getIndexableGames().includes('dmz') is exactly
  // dmz.indexable !== false today (true), so this is byte-identical -- the point is that
  // sitemap membership reads the indexability axis, never the generation switch.
  if (getIndexableGames().includes(D)) {
    // DMZ articles (type='dmz-article'; lastmod = updated_at, created_at fallback --
    // same Gap-3 recrawl signal as the intel articles above, now that the column is live).
    // HONESTY GATE: published AND noindex=false (the .eq('noindex', false) below), matching the
    // marathon + bodycam emitters. This is load-bearing SINCE THE 2026-10-02 section-fallback:
    // dmzSectionForArticle no longer returns null for an unmapped row (it falls back to
    // editorial.defaultArticleSection), so a noindex row can no longer be silently dropped by a
    // null section -- the query is now the sole noindex guard, so a noindex URL never reaches the map.
    try {
      const { data: dmzRows } = await supabase.from('feed_items')
        .select('slug, created_at, updated_at, tags').eq('game_slug', D).eq('is_published', true).eq('noindex', false)
        .order('created_at', { ascending: false });
      (dmzRows || []).forEach((r) => {
        const section = sectionForArticle(D, r);
        if (!section) { console.warn('[sitemap] unmapped published article skipped -- ' + D + ' / ' + r.slug); return; }
        add(BASE + '/dmz/' + section + '/' + r.slug, D, 'dmz-article', lm(r.updated_at || r.created_at), 'monthly', 0.6);
      });
    } catch (err) { console.error('[sitemap] dmz feed fetch threw:', err); }

    // DMZ entity hubs + verified detail pages (type='dmz-entity'), row-count gated.
    try {
      for (const key of DMZ_ENTITY_KEYS) {
        const entity = DMZ_ENTITIES[key];
        const rows = await fetchDmzSlugs(entity);
        if (!rows || rows.length === 0) continue; // no rows -> no hub, no details
        add(BASE + entity.routeBase, D, 'dmz-entity', lm(maxUpdatedAt(rows.filter((r) => r.verified === true))), 'daily', 0.85);
        // Details: verified AND over the entity's depth floor (Brief 180; no floor = verified alone).
        rows.filter((r) => entityDetailIndexable(entity, r)).forEach((r) =>
          add(BASE + entity.routeBase + '/' + r.slug, D, 'dmz-entity', lm(r.updated_at), 'weekly', 0.7));
      }
    } catch (err) { console.error('[sitemap] dmz entity fetch threw:', err); }

    // DMZ weapons (type='dmz-entity'), VERIFIED-row gated -- not the entity rule above, which emits a hub for
    // any row: weapons rows are inserted verified=false first. Hub only when >= 1 weapon is verified (the
    // weaponsHubRobots rule its route uses); details only for verified rows (the weaponDetailRobots rule).
    // Brief 221: a detail page's lastmod is the later of its updated_at and WEAPON_CAMOS_UPDATED (the camo block,
    // lib/dmz/weaponCamos.js), as its WebPage.dateModified; the hub's lastmod is unchanged.
    try {
      const weaponRows = await fetchDmzWeaponSlugs();
      const verifiedWeapons = weaponRows.filter((r) => r.verified === true);
      if (verifiedWeapons.length > 0) {
        add(BASE + WEAPONS_HUB.routeBase, D, 'dmz-entity', lm(maxUpdatedAt(verifiedWeapons)), 'daily', 0.85);
        verifiedWeapons.forEach((r) => add(BASE + WEAPONS_HUB.routeBase + '/' + r.slug, D, 'dmz-entity', camosDateIfLater(r.updated_at) || lm(r.updated_at), 'weekly', 0.7));
      }
    } catch (err) { console.error('[sitemap] dmz weapons fetch threw:', err); }

    // DMZ section hubs (type='dmz-section'), gated on the SHARED sectionHasContent
    // predicate (the same one the /dmz/[section] noindex tag uses) -- no drift.
    // lastmod (DMZ-only helper, lib/dmz/sitemapLastmod.js): the later of the newest dmz-article entry
    // emitted above that the page lists and the page's hash-pinned config date. No DB read, no clock.
    try {
      for (const sec of dmz.sections) {
        if (!(await sectionHasContent(sec))) continue; // noindexed shell -> excluded
        add(BASE + '/dmz/' + sec.slug, D, 'dmz-section', dmzPageLastmod(sec.slug, out), 'weekly', 0.8);
      }
    } catch (err) { console.error('[sitemap] dmz section gate threw:', err); }

    // The /dmz hub itself (indexable while dmz.indexable); lastmod from the same helper.
    add(BASE + '/dmz', D, 'dmz-section', dmzPageLastmod('hub', out), 'daily', 0.9);

    // Static DMZ explainer pages (no DB read). lastmod = the page's own CONTENT_CHANGED, a fixed real date
    // (never new Date()): the last wording change. Each page's source-check date (LAST_UPDATED) is separate.
    add(BASE + '/dmz/bounties', D, 'dmz-section', BOUNTIES_CONTENT_CHANGED, 'weekly', 0.8);
    add(BASE + '/dmz/bosses', D, 'dmz-section', BOSSES_CONTENT_CHANGED, 'weekly', 0.8);

    // DMZ WEAPON BUILDS (type='dmz-build'; its OWN sitemap child sitemap-dmz-builds.xml, so
    // "is the DMZ build engine indexing?" is a measurable signal in isolation -- Fable SEO
    // ruling). Emits /dmz/builds/[weapon] ONLY for builds whose DERIVED is_indexable is true:
    // fetchIndexableBuildEntries reuses the SAME isBuildIndexable the route uses (one gate,
    // two callers). ERROR-VS-EMPTY (the build_pages posture, NOT the entity catch-continue):
    // a read error THROWS and propagates out of computeEligible (Next serves the last-good
    // cached sitemap); a legitimate empty yields 0 URLs. Deliberately NOT wrapped in try/catch.
    const buildEntries = await fetchIndexableBuildEntries();
    // The HUB itself (/dmz/builds), row-count gated like the entity hubs: emitted ONLY when >= 1
    // indexable build exists (0 -> the hub is noindexed + absent here, consistent). type='dmz-build'
    // so the type-field partition drops it in sitemap-dmz-builds.xml (no matcher change). lastmod =
    // the newest build's updatedAt.
    if (buildEntries.length > 0) {
      add(BASE + '/dmz/builds', D, 'dmz-build', lm(maxUpdatedAt(buildEntries.map((b) => ({ updated_at: b.updatedAt })))), 'weekly', 0.8);
    }
    buildEntries.forEach((b) => add(BASE + '/dmz/builds/' + b.weaponSlug, D, 'dmz-build', lm(b.updatedAt), 'weekly', 0.7));
  }

  // ── WARDOGS (game='wardogs'), gated on the INDEXABILITY axis (Stage 6 Track 2). INERT
  // while wardogs.indexable is false: getIndexableGames() excludes it -> this emits NOTHING ->
  // the partition wardogs bucket stays empty -> the sitemap is byte-identical. Articles only
  // (no entity/build verticals yet); section derived per-row via wardogsSectionForArticle.
  // HONESTY GATE: published AND noindex=false (the .eq('noindex', false) below) -- load-bearing since
  // the 2026-10-02 section-fallback, because the resolver no longer returns null for an unmapped row
  // (it falls back to editorial.defaultArticleSection), so the query is now the sole noindex guard.
  // lastmod = updated_at, created_at fallback. Read error caught + logged (non-fatal; block yields 0).
  if (getIndexableGames().includes('wardogs')) {
    try {
      const { data: wdRows } = await supabase.from('feed_items')
        .select('slug, created_at, updated_at, tags').eq('game_slug', W).eq('is_published', true).eq('noindex', false)
        .order('created_at', { ascending: false });
      (wdRows || []).forEach((r) => {
        const section = sectionForArticle(W, r);
        if (!section) { console.warn('[sitemap] unmapped published article skipped -- ' + W + ' / ' + r.slug); return; }
        // Brief 228: the respawn page's observed block has its own content date (later of updated_at and that date).
        const wdLastmod = r.slug === RESPAWN_OBSERVED_SLUG ? (respawnDateIfLater(r.updated_at) || lm(r.updated_at || r.created_at)) : lm(r.updated_at || r.created_at);
        add(BASE + '/wardogs/' + section + '/' + r.slug, W, 'wardogs-article', wdLastmod, 'monthly', 0.6);
      });
    } catch (err) { console.error('[sitemap] wardogs feed fetch threw:', err); }

    // Section hubs (type='wardogs-section'), gated on the SHARED sectionHasContent predicate -- the
    // same one the /wardogs/[section] noindex tag uses, so the sitemap and the page never drift.
    // Mirrors the DMZ section-hub emitter above.
    try {
      for (const sec of wardogs.sections) {
        if (sec.slug === 'economy') continue; // dedicated hub route (app/wardogs/economy) -> added explicitly below
        if (!(await wardogsSectionHasContent(sec))) continue; // noindexed empty section -> excluded
        add(BASE + '/wardogs/' + sec.slug, W, 'wardogs-section', undefined, 'weekly', 0.8);
      }
    } catch (err) { console.error('[sitemap] wardogs section gate threw:', err); }

    // The /wardogs landing itself (indexable while wardogs.indexable; DB-driven -> no lastmod).
    add(BASE + '/wardogs', W, 'wardogs-section', undefined, 'daily', 0.9);

    // The LIVE TOOL/PRODUCT landings -- the single source of truth is wardogs.tools (Loadouts,
    // Tier List, Economy, Arsenal): each is an indexable discoverable hub (real value-prop
    // content; inherits the subtree robots gate), the same posture as /marathon/advisor +
    // /bodycam/builder. No lastmod (tool pages, DB-driven). Per-artifact leaves stay noindex +
    // out of the sitemap (/wardogs/loadouts/build/<slug>, /wardogs/arsenal/<slug>,
    // /wardogs/economy/stat/<key>). NOTE: /wardogs/economy is intentionally NOT emitted by the
    // section loop above (skipped at 'economy') -- it comes from here, once, via this loop.
    // type='wardogs-section' -> partitions into the wardogs bucket unchanged.
    (wardogs.tools || []).forEach(function (t) {
      add(BASE + t.href, W, 'wardogs-section', undefined, 'weekly', 0.8);
    });

    // Channel B WEAPON-TYPE loadout hubs (/wardogs/loadouts/best/<type>) -- INDEXABLE synthesis
    // pages, only the SHIPPED ones (lib/wardogs/loadoutHubs.js: the ramp switch). Per-weapon LEAF
    // pages stay NOINDEX + out of the sitemap until the GSC-evidence ramp promotes them (Channel B
    // scope). DB-driven -> no lastmod. type='wardogs-section' -> wardogs bucket, partition unchanged.
    shippedTypeHubs().forEach(function (h) {
      add(BASE + '/wardogs/loadouts/best/' + h.slug, W, 'wardogs-section', undefined, 'weekly', 0.8);
    });

    // "Your Wardogs Economy" personalized-spend tool (Wave 2, the viral hook). It is now a
    // first-class entry in wardogs.tools, so the tools loop above ALREADY emits its clean landing
    // -- no separate add here (a second add would duplicate the URL and fail the partition dedup).
    // The ?params share variants stay noindex + canonical -> this clean URL (page generateMetadata).
  }

  // ── PUBG: DED.NET (game='pubg-dednet'), gated on the INDEXABILITY axis (Phase 1). INERT while
  // pubg-dednet.indexable is false: getIndexableGames() excludes it -> this emits NOTHING -> the
  // partition pubgDednet bucket stays empty -> the sitemap is byte-identical. Articles only;
  // section derived per-row via dednetSectionForArticle. HONESTY GATE: published AND noindex=false
  // (the .eq('noindex', false) below) -- load-bearing since the 2026-10-02 section-fallback, because
  // the resolver no longer returns null for an unmapped row (it falls back to
  // editorial.defaultArticleSection), so the query is now the sole noindex guard. lastmod =
  // updated_at, created_at fallback. Read error caught + logged (non-fatal).
  if (getIndexableGames().includes('pubg-dednet')) {
    try {
      const { data: pdRows } = await supabase.from('feed_items')
        .select('slug, created_at, updated_at, tags').eq('game_slug', PD).eq('is_published', true).eq('noindex', false)
        .order('created_at', { ascending: false });
      (pdRows || []).forEach((r) => {
        const section = sectionForArticle(PD, r);
        if (!section) { console.warn('[sitemap] unmapped published article skipped -- ' + PD + ' / ' + r.slug); return; }
        add(BASE + '/pubg-dednet/' + section + '/' + r.slug, PD, 'pubg-dednet-article', lm(r.updated_at || r.created_at), 'monthly', 0.6);
      });
    } catch (err) { console.error('[sitemap] pubg-dednet feed fetch threw:', err); }

    // Section hubs + landing, SAME shape as the Wardogs/DMZ emitters. This whole block is gated on
    // pubg-dednet.indexable (false today), so it stays EMPTY until the flip -- then it emits the
    // landing + every content-bearing section, pre-empting the articles-only gap.
    try {
      for (const sec of pubgDednet.sections) {
        if (!(await dednetSectionHasContent(sec))) continue; // noindexed empty section -> excluded
        add(BASE + '/pubg-dednet/' + sec.slug, PD, 'pubg-dednet-section', undefined, 'weekly', 0.8);
      }
    } catch (err) { console.error('[sitemap] pubg-dednet section gate threw:', err); }

    // The /pubg-dednet landing itself (indexable while pubg-dednet.indexable; DB-driven -> no lastmod).
    add(BASE + '/pubg-dednet', PD, 'pubg-dednet-section', undefined, 'daily', 0.9);
  }

  // ── BODYCAM (game='bodycam'), gated on the INDEXABILITY axis. bodycam.indexable flipped TRUE
  // 2026-10-02 (selective). getIndexableGames() now includes it, so this block emits the INDEXABLE set
  // ONLY: the landing, the content-bearing editor sections (field-intel, modes via sectionHasContent),
  // and published articles with noindex=false. DELIBERATELY EXCLUDED (they are NOINDEX by their own
  // robots key, and a sitemap must not list noindex URLs): the attachment builder (/bodycam/builder, no
  // published parts), the per-weapon pages (/bodycam/weapons/<slug>, names only), and the 'data'
  // sections arsenal/maps (coming-soon shells). Per-part pages (/bodycam/attachments/<slug>) remain
  // deferred (empty table). All reads game_slug='bodycam'-scoped. Errors caught + logged (non-fatal).
  if (getIndexableGames().includes(BC)) {
    // Articles: published AND noindex=false -- same honesty gate as the marathon emitter, so a
    // live-but-noindex row (e.g. the classes explainer) stays OUT of the sitemap until its own
    // noindex clears. Section derived per-row via bodycamSectionForArticle (unmapped -> dropped).
    try {
      const { data: bcRows } = await supabase.from('feed_items')
        .select('slug, created_at, updated_at, tags').eq('game_slug', BC).eq('is_published', true).eq('noindex', false)
        .order('created_at', { ascending: false });
      (bcRows || []).map((r) => ({ r, section: bodycamSectionForArticle(r) })).filter((x) => x.section)
        .forEach((x) => add(BASE + '/bodycam/' + x.section + '/' + x.r.slug, BC, 'bodycam-article', lm(x.r.updated_at || x.r.created_at), 'monthly', 0.6));
    } catch (err) { console.error('[sitemap] bodycam feed fetch threw:', err); }

    // Section hubs, gated on the SHARED sectionHasContent predicate -- the SAME one the
    // /bodycam/[section] noindex tag uses (components/game/GameSectionPage), so the sitemap and the
    // page never drift. Data sections (arsenal/maps) return false (source!=='editor') and are excluded.
    try {
      for (const sec of bodycam.sections) {
        if (!(await bodycamSectionHasContent(bodycam, sec))) continue;
        add(BASE + '/bodycam/' + sec.slug, BC, 'bodycam-section', undefined, 'weekly', 0.8);
      }
    } catch (err) { console.error('[sitemap] bodycam section gate threw:', err); }

    // DELIBERATELY NOT EMITTED (2026-10-02 selective-indexing brief): the per-weapon pages
    // (/bodycam/weapons/<slug>) and the attachment builder (/bodycam/builder). Both are NOINDEX by
    // their OWN robots key -- names-only weapons with honest-null stats, and a builder with no published
    // parts -- and a sitemap must never list a noindex URL. Restore both emitters here (weapons loop via
    // weapon_stats + the builder add) once verified weapon/part data is seeded AND their page robots flip
    // back to the indexable path. The 'data' sections arsenal/maps are likewise excluded (the
    // sectionHasContent gate above drops them).

    // The landing (DB-driven -> no lastmod).
    add(BASE + '/bodycam', BC, 'bodycam-section', undefined, 'daily', 0.9);
  }

  // ── HONEST LASTMOD FLOOR (migrated Marathon namespace) ──────────────────────
  // Applied here, once, over the assembled set (a filter, never a per-add sprinkle, so the
  // rule cannot drift between emitters). For every /marathon/* url -- all of which went live
  // at their CURRENT path on the 2026-08-20 migration -- lastmod becomes the LATER of its
  // real content/data date and the go-live date; a page with no real date (a static tool
  // page like /marathon/cradle, or a data hub whose rows predate the move) takes the go-live
  // date. The MARATHON_LIVE_DATELESS pages are excluded (kept dateless). Non-/marathon urls
  // (homepage, /about, /join) and other games are left exactly as emitted. This is purely a
  // lastmod floor: no url, changefreq, priority, or partition tag is touched, so the partition
  // invariant below is unaffected.
  applyLastmodFloor(out, {
    game: M,
    prefix: BASE + '/marathon',
    floor: MARATHON_MIGRATION_GOLIVE,
    dateless: MARATHON_LIVE_DATELESS,
  });

  // RUNTIME PARTITION INVARIANT (Change 1): assert union==eligible-set AND pairwise
  // disjoint here, at compute time, so EVERY consumer (all three child routes) is
  // guaranteed a valid partition every regeneration -- not only when a route happens
  // to call partitionEligible. Throws on violation -> Next serves last-good cached ISR.
  assertPartition(out);
  return out;
}
