// app/wardogs/loadouts/best/[type]/page.js
// Channel B Phase B1 -- WEAPON-TYPE loadout hub ("best assault rifle loadout in Wardogs"). SSR,
// crawlable, INDEXABLE. Computed deterministically from the store (weapon_stats + wardogs_ttk) via the
// SAME solver the tool uses (assembleLoadout), scoped to one weapon_type. Registry-light: which type
// hubs are live is `lib/wardogs/loadoutHubs.js` (only assault-rifle shipped in this proof; a non-shipped
// type notFound()s until fan-out). No DB writes. Provenance attributed; prices honest-null.
//
// FRAMING (hard rule): "fastest time-to-kill" + class caveats -- never an unqualified "best gun" (TTK
// ignores reload/range/recoil/handling; THE READ's CAVEAT says so). SEO lives in the STRUCTURE
// (title/H1/meta/query-shaped URL); THE READ is genuine analysis, front-loaded, NOT keyword-stuffed.

import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { loadLoadoutContext } from '@/lib/wardogs/loadLoadoutContext';
import { assembleLoadout, pickDetail } from '@/lib/wardogs/assembleLoadout';
import { isRankedCandidate } from '@/lib/wardogs/loadoutSolver';
import { typeHubBySlug, isShippedTypeHub, shippedTypeHubs } from '@/lib/wardogs/loadoutHubs';
import { entitySlugFor } from '@/lib/coverage';
import TypeHubResult from '@/components/wardogs/TypeHubResult';
import ViewTracker from '@/components/ViewTracker';
import { safeJsonLd } from '@/lib/security/safeJsonLd';
import WardogsDataNotice from '@/app/wardogs/WardogsDataNotice';
import { getWardogsFreshness } from '@/lib/wardogs/wardogsFreshness';
import { weaponVintages, combinedCredit, tagPlan, applyTagPlan } from '@/lib/wardogs/dataVintage';
import { LOADOUT_PRICE_SOURCE } from '@/lib/wardogs/priceSource';

export const dynamic = 'force-dynamic';

const BASE = 'https://cyberneticpunks.com';
const HUB_PLAYSTYLE = 'balanced'; // the neutral canonical ranking for the indexable page

// One store read per request, shared by generateMetadata + the page (force-dynamic -> same request).
const getContext = cache(loadLoadoutContext);

// Compute the type-scoped, solved board. Returns null for an unknown/non-shipped type.
const getHubData = cache(async function getHubData(slug) {
  const hub = typeHubBySlug(slug);
  if (!hub || !hub.shipped) return null;
  const { weapons, ttk } = await getContext();
  const scoped = (weapons || []).filter((w) => w.weapon_type === hub.weaponType);
  const meta = assembleLoadout({ weapons: scoped, ttk }, { careerLevel: null, budget: null, playstyle: HUB_PLAYSTYLE });

  // SLOT NORMALIZATION: solveLoadout buckets weapons by slot (slotOf) -- pistols/sidearms land in
  // 'secondary', everything else in 'primary'. A TYPE hub is a single weapon_type, so its whole
  // class sits in ONE slot; for a sidearm hub that slot is 'secondary'. Remap the occupied slot to
  // 'primary' so the render (and the runner-up detail below) reads one slot uniformly across types.
  if (!((meta.candidates.primary || []).some((c) => c.rankable)) && (meta.candidates.secondary || []).some((c) => c.rankable)) {
    meta.candidates.primary = meta.candidates.secondary;
    meta.candidates.secondary = [];
    meta.recommendation.primary = meta.recommendation.secondary || null;
    meta.recommendation.secondary = null;
    meta.detail.primary = meta.detail.secondary || null;
    meta.detail.secondary = null;
  }

  const ranked = ((meta.candidates && meta.candidates.primary) || []).filter(isRankedCandidate);
  const pick = (meta.recommendation && meta.recommendation.primary) || null;
  const runnerUp = ranked.filter((c) => !pick || c.weapon_name !== pick.weapon_name)[0] || null;
  const gapMs = pick && runnerUp && pick.weighted_ttk_ms != null && runnerUp.weighted_ttk_ms != null
    ? Math.round(Math.abs(runnerUp.weighted_ttk_ms - pick.weighted_ttk_ms)) : null;
  // Detail for the runner-up too, so the head-to-head hero card renders its real image + curves
  // (assembleLoadout only builds detail for primary/secondary; the hub's #2 needs the same).
  if (runnerUp) meta.detail.runnerUp = pickDetail(runnerUp, scoped, ttk);
  // Brief 319: credit + per-weapon pre-patch tags from the board's own TTK rows (their verified_source).
  const rankedNames = new Set(ranked.map((c) => c.weapon_name));
  const boardTtk = (ttk || []).filter((r) => rankedNames.has(r.weapon_name));
  const freshness = await getWardogsFreshness();
  const allVintages = weaponVintages(boardTtk, freshness.latestPatch);
  // Brief 320: one page-level line when every ranked weapon is still old; otherwise tag only the still-old ones.
  const plan = tagPlan(allVintages, [...rankedNames], freshness.latestPatch);
  const vintages = applyTagPlan(allVintages, plan);
  const credit = combinedCredit(boardTtk);
  const sourceCount = new Set(Object.values(allVintages).flatMap((v) => v.sources)).size;
  return { hub, meta, ranked, pick, runnerUp, gapMs, freshness, vintages, vintageLine: plan.pageLine, credit, sourceCount };
});

// Deterministic THE READ -- FRONT-LOADS the answer in natural, search-aligned terms (no LLM, no
// keyword-stuffing). Ends with a CAVEAT paragraph -> TheRead renders it as the "THE CATCH" callout.
// credit / sourceCount (Brief 319): who the board's numbers are attributed to, read from its TTK rows.
function buildRead({ hub, pick, runnerUp, gapMs, ranked, credit, sourceCount }) {
  if (!pick) return '';
  const paras = [];
  const specialists = hub.specialists || [];
  const pickIsSpecialist = specialists.indexOf(pick.weapon_name) !== -1;
  const conventional = pickIsSpecialist
    ? (ranked.find((c) => specialists.indexOf(c.weapon_name) === -1) || null)
    : null;

  if (pickIsSpecialist) {
    // SPECIALIST #1 (e.g. sniper -> AMR 50): lead with the true fastest-TTK honestly, flag it as a
    // specialist, then hand the reader the top CONVENTIONAL pick. The board is NOT re-ranked.
    let lead = 'The fastest time-to-kill among ' + hub.plural + ' in Wardogs belongs to the ' + pick.weapon_name;
    if (pick.weighted_ttk_ms != null) lead += ' -- about ' + pick.weighted_ttk_ms + 'ms on a balanced profile';
    lead += '. But the ' + pick.weapon_name + ' is ' + (hub.specialistNote || 'a situational specialist, not the everyday pick') ;
    paras.push(lead);
    if (conventional) {
      let prac = 'For the conventional ' + hub.lower + ' you would actually run in most fights, the '
        + conventional.weapon_name + ' is the fastest-TTK standard ' + hub.lower;
      if (conventional.weighted_ttk_ms != null) prac += ' at ' + conventional.weighted_ttk_ms + 'ms';
      prac += ' -- that is the pick this guide would hand most players.';
      paras.push(prac);
    }
    paras.push('The full board below scores ' + ranked.length + ' ' + hub.plural
      + ' on measured time-to-kill from community ballistics testing, ranked honestly by raw kill speed -- '
      + 'the ' + pick.weapon_name + ' really is first on the trigger; the context is what it costs you to carry.');
    paras.push('CAVEAT: Time-to-kill measures raw killing speed at the trigger. It does not weigh reload time, '
      + 'effective range, recoil control, or handling -- which is exactly why the fastest ' + hub.lower + ' on paper '
      + 'is not always the one you should run. These figures are attributed to ' + (credit || 'community testing') + ', not yet '
      + 'Bulkhead-official. This board ranks the weapon type by time-to-kill; to solve within a cash budget '
      + '(gun + ammo, patch-notes prices where stated, else community-recorded), use the Loadout Finder.');
    return paras.join('\n\n');
  }

  let lead = 'The best ' + hub.lower + ' loadout in Wardogs right now is the ' + pick.weapon_name
    + '. It posts the fastest measured time-to-kill of any ' + hub.lower + ' in the game';
  if (pick.weighted_ttk_ms != null) lead += ' -- about ' + pick.weighted_ttk_ms + 'ms on a balanced profile';
  if (runnerUp && gapMs != null) lead += ', ' + gapMs + 'ms clear of the ' + runnerUp.weapon_name + ', the next-fastest';
  lead += '.';
  paras.push(lead);
  paras.push('That order comes from scoring ' + ranked.length + ' ' + hub.plural
    + ' on measured time-to-kill from community ballistics testing -- not on feel, and not on a spec sheet. '
    + (sourceCount > 1
      ? 'The numbers come from more than one attributed data set (each weapon is tagged on the board), so compare across data sets with care.'
      : 'Every number traces back to the same attributed data set, so the whole board is comparable like-for-like.'));
  paras.push('CAVEAT: Time-to-kill measures raw killing speed at the trigger. It does not weigh reload time, '
    + 'effective range, recoil control, or handling -- a rifle that wins on paper can still lose a fight it '
    + 'cannot keep on target. These figures are attributed to ' + (credit || 'community testing') + ', not yet Bulkhead-official. '
    + 'This board ranks the weapon type by time-to-kill; to solve within a cash budget (gun + ammo, '
    + 'patch-notes prices where stated, else community-recorded), use the Loadout Finder.');
  return paras.join('\n\n');
}

export async function generateMetadata({ params }) {
  const { type } = await params;
  const data = await getHubData(type);
  if (!data) return { title: 'Loadout guide not found', robots: { index: false, follow: false } };
  const { hub, pick } = data;
  const title = 'Best ' + hub.label + ' Loadout in Wardogs - Ranked by TTK';
  const description = 'The best ' + hub.lower + ' loadout in Wardogs, '
    + (pick ? 'led by the ' + pick.weapon_name + ', ' : '')
    + 'ranked by measured time-to-kill from community ballistics testing. See the full board, per-weapon TTK, and the reasoning.';
  const url = BASE + '/wardogs/loadouts/best/' + hub.slug;
  return {
    // Brand suffix dropped to keep the SERP <title> <=60 chars (e.g. "Best Marksman Rifle
    // Loadout in Wardogs - Ranked by TTK" = 53); the keyword-carrying title stays intact.
    title: { absolute: title },
    description,
    keywords: 'best ' + hub.lower + ' Wardogs, Wardogs ' + hub.lower + ' loadout, best Wardogs '
      + hub.plural + ', Wardogs ' + hub.lower + ' TTK, Wardogs ' + hub.lower + ' tier list',
    // Indexable: inherits index from the /wardogs subtree (wardogs.indexable). follow always.
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: 'Cybernetic Punks', type: 'article' },
    twitter: { card: 'summary_large_image', site: '@Cybernetic87250', title, description },
  };
}

export default async function TypeHubPage({ params }) {
  const { type } = await params;
  if (!isShippedTypeHub(type)) notFound();
  const data = await getHubData(type);
  if (!data || !data.pick) notFound(); // no ranked data -> honest-null: do not publish an empty hub

  const { hub, meta, pick } = data;
  const analysis = buildRead(data);
  const url = BASE + '/wardogs/loadouts/best/' + hub.slug;

  const breadcrumbLd = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: BASE },
      { '@type': 'ListItem', position: 2, name: 'Wardogs', item: BASE + '/wardogs' },
      { '@type': 'ListItem', position: 3, name: 'Loadouts', item: BASE + '/wardogs/loadouts' },
      { '@type': 'ListItem', position: 4, name: 'Best ' + hub.label + ' Loadout', item: url },
    ],
  };
  const itemListLd = {
    '@context': 'https://schema.org', '@type': 'ItemList',
    name: 'Best ' + hub.plural + ' in Wardogs by time-to-kill',
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    numberOfItems: data.ranked.length,
    itemListElement: data.ranked.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.weapon_name })),
  };

  const otherHubs = shippedTypeHubs().filter((h) => h.slug !== hub.slug);

  return (
    <>
      <ViewTracker slug={'loadouts-best-' + hub.slug} type="tool" gameSlug="wardogs" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListLd) }} />

      {/* Crawlable SSR hero -- breadcrumb + query-matched H1 + front-loaded lead + honesty strip. */}
      <section style={{ background: 'var(--bg-page)', color: '#fff', borderBottom: '1px solid var(--border)', padding: '30px 24px 22px', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ maxWidth: 1000, margin: '0 auto' }}>
          <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 16, fontSize: 10, letterSpacing: 1.5, fontFamily: 'monospace', fontWeight: 700, flexWrap: 'wrap' }}>
            <Link href="/wardogs" style={{ color: 'var(--text-tertiary)', textDecoration: 'none' }}>WARDOGS</Link>
            <span style={{ color: 'var(--text-tertiary)', opacity: 0.4 }}>/</span>
            <Link href="/wardogs/loadouts" style={{ color: 'var(--text-tertiary)', textDecoration: 'none' }}>LOADOUTS</Link>
            <span style={{ color: 'var(--text-tertiary)', opacity: 0.4 }}>/</span>
            <span style={{ color: 'var(--text-secondary)' }}>BEST {hub.label.toUpperCase()}</span>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', boxShadow: '0 0 7px var(--accent-glow)' }} />
            <span style={{ fontSize: 10, letterSpacing: 3, fontWeight: 800, color: 'var(--accent)', fontFamily: 'monospace' }}>LOADOUT INTEL &middot; {hub.label.toUpperCase()}</span>
          </div>

          <h1 style={{ fontSize: 'clamp(26px, 4vw, 40px)', fontWeight: 900, letterSpacing: '-0.6px', lineHeight: 1.05, margin: '0 0 14px' }}>
            Best {hub.label} Loadout in Wardogs
          </h1>

          <p style={{ fontSize: 'clamp(15px, 1.6vw, 17px)', color: 'var(--text-primary)', lineHeight: 1.6, maxWidth: 730, margin: '0 0 20px', fontWeight: 500 }}>
            The fastest-killing {hub.lower} in Wardogs is the{' '}
            <span style={{ color: 'var(--accent)', fontWeight: 800 }}>{pick.weapon_name}</span> &mdash; ranked here by
            measured <span style={{ color: 'var(--accent)', fontWeight: 800 }}>time-to-kill</span> across every {hub.lower} in
            the game, with the reasoning and the full board below. Fastest TTK, not an unqualified &ldquo;best gun.&rdquo;
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
            {[
              { k: 'MEASURED TTK', v: 'Ranked on real time-to-kill from community ballistics testing - not vibes.' },
              { k: 'ATTRIBUTED', v: 'Combat numbers credited to ' + data.credit + ', not yet Bulkhead-official.' },
              { k: 'COST-AWARE', v: 'The Loadout Finder solves within a cash budget (gun + ammo) - ' + LOADOUT_PRICE_SOURCE + '.' },
            ].map((item) => (
              <div key={item.k} style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderLeft: '3px solid var(--accent)', borderRadius: '0 3px 3px 0', padding: '11px 13px' }}>
                <div style={{ fontSize: 10, letterSpacing: 1.5, fontWeight: 800, color: 'var(--accent)', fontFamily: 'monospace', marginBottom: 5 }}>
                  <span style={{ marginRight: 6 }}>&#9698;</span>{item.k}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{item.v}</div>
              </div>
            ))}
          </div>
          <WardogsDataNotice page="loadouts/best/[type]" style={{ marginTop: 10 }} freshness={data.freshness} />
        </div>
      </section>

      <TypeHubResult
        hub={hub}
        meta={meta}
        analysis={analysis}
        vintages={data.vintages}
        vintageLine={data.vintageLine}
        footer={
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <Link href="/wardogs/loadouts" style={{ display: 'inline-block', padding: '12px 22px', background: 'var(--accent)', color: 'var(--bg-page)', borderRadius: 2, fontSize: 12, fontWeight: 900, letterSpacing: 1, textDecoration: 'none' }}>
                GENERATE YOUR OWN CUSTOM LOADOUT &rarr;
              </Link>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 8 }}>
                Set your level, budget, and playstyle and the solver builds a full loadout for you.
              </div>
            </div>

            {/* Internal mesh: back to the tool/hub + sibling type hubs (auto-populates on fan-out). */}
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <div style={{ fontSize: 9, letterSpacing: 2, color: 'var(--text-tertiary)', fontWeight: 800, fontFamily: 'monospace', marginBottom: 10 }}>MORE LOADOUT INTEL</div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link href="/wardogs/loadouts" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textDecoration: 'none', border: '1px solid var(--border)', borderRadius: 3, padding: '7px 12px' }}>
                  Wardogs Loadouts &mdash; the finder
                </Link>
                {otherHubs.map((h) => (
                  <Link key={h.slug} href={'/wardogs/loadouts/best/' + h.slug} style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textDecoration: 'none', border: '1px solid var(--border)', borderRadius: 3, padding: '7px 12px' }}>
                    Best {h.label} Loadout
                  </Link>
                ))}
              </div>
            </div>

            {/* Related tools (the missing hub -> tier-list / economy / arsenal direction). */}
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
              <div style={{ fontSize: 9, letterSpacing: 2, color: 'var(--text-tertiary)', fontWeight: 800, fontFamily: 'monospace', marginBottom: 10 }}>RELATED</div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link href="/wardogs/tier-list" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textDecoration: 'none', border: '1px solid var(--border)', borderRadius: 3, padding: '7px 12px' }}>Weapon tier list by TTK</Link>
                <Link href="/wardogs/economy" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textDecoration: 'none', border: '1px solid var(--border)', borderRadius: 3, padding: '7px 12px' }}>Weapon economy &amp; unlocks</Link>
                <Link href="/wardogs/arsenal" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textDecoration: 'none', border: '1px solid var(--border)', borderRadius: 3, padding: '7px 12px' }}>Full weapon arsenal</Link>
              </div>
            </div>

            {/* In-content: every weapon this hub ranks -> its arsenal detail page (the page already names them). */}
            {data.ranked.length > 0 && (
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                <div style={{ fontSize: 9, letterSpacing: 2, color: 'var(--text-tertiary)', fontWeight: 800, fontFamily: 'monospace', marginBottom: 10 }}>WEAPON DETAILS ({hub.label.toUpperCase()})</div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {data.ranked.map((c) => (
                    <Link key={c.weapon_name} href={'/wardogs/arsenal/' + entitySlugFor('weapon', c.weapon_name)} style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textDecoration: 'none', border: '1px solid var(--border)', borderRadius: 3, padding: '7px 12px' }}>
                      {c.weapon_name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        }
      />
    </>
  );
}
