// app/marathon/modes/deathmatch/page.js
// ============================================================
// MARATHON DEATHMATCH (BETA) -- a sourced, citable mode page (Brief 539, 2026-12-09)
// ============================================================
// Every fact on this page has a row in the "How we know it" table, and every row names its source type.
// The data lives in lib/marathon/deathmatch.js (one definition for the page, the sitemap and the tests).
// Developer-stated plans are shown as plans, attributed with "The developers said", never as features.
// No FAQPage or Question/Answer markup (doctrine A1): the Q&A is visible text only. The only JSON-LD is
// one WebPage block, citing the Bungie 1.3.0 notes. Dates are fixed strings, never new Date().
// Design tokens match app/marathon/pve/page.js and app/marathon/modes/vault-breaker/page.js.
//
// Brief 543 (2026-12-09): visual upgrade only, no new facts. Summary tiles, source badges (derived in
// code from each row's source type), a point-scoring diagram (original inline SVG), power weapon cards, a
// plans timeline and image slots (lib/marathon/deathmatchImages.js). An image slot renders only when it is
// fully filled in; an empty slot renders nothing. No client-side JavaScript, no animation.
//
// Brief 545 (2026-12-09): Bungie promotional images in the promo slots (hero, banner, Marathon art band), each
// captioned "Promotional art, not gameplay footage." and credited to Bungie. Gameplay slots (weapon cards, the
// From the match band) stay empty. Images are never shown wider than their pixel width and carry no effects.
//
// Brief 557 (2026-12-11): the developers' December 11 post "From Symbiosis to Evolved" (X) as a new source type.
// It is linked in the sources block (rel noreferrer, new tab) and nowhere else; the JSON-LD is unchanged apart
// from dateModified. The plans timeline header lists the source types its plans rest on, and each plan shows
// when the developers said it lands (or that no date was given).

import Link from 'next/link';
import { safeJsonLd } from '@/lib/security/safeJsonLd';
import {
  CONTENT_CHANGED, DATE_PUBLISHED, ARTICLE_URL, EVOLVED_URL, EVOLVED_TITLE, planSourceTypes, PAGE_URL, PAGE_TITLE, H1, NOTES_URL, NOTES_1301_URL,
  SYMBIOSIS_PAGE, DEV_UPDATE_SEP14_URL, SOURCE_TYPES, QUICK_ANSWER, HOW_WE_KNOW, AGREEMENT_LINE,
  COMPARISON_COLUMNS, COMPARISON, COMPARISON_SOURCE, QA, PLANS, UNKNOWNS, CHANGE_LOG, CHECKED_LINE, articleRef,
  BADGES, badgeForType, badgesForRows, LEGEND, TILES, SCORING, POWER_WEAPONS, POWER_WEAPON_LINE,
  POWER_WEAPON_NOTE, PLAN_TAG,
} from '@/lib/marathon/deathmatch';
import { SLOTS, SHOT_IDS, ART_IDS, validSlot, displayWidth } from '@/lib/marathon/deathmatchImages';

// --- design tokens (match app/marathon/pve/page.js) ---
const BG = '#121418';
const CARD_BG = '#1a1d24';
const DEEP_BG = '#0e1014';
const BORDER = '#22252e';
const ORANGE = '#ff8800'; // the GAME MODES accent (shared with Vault Breaker and the PvE hub)
const CYAN = '#00d4ff';
const RED = '#ff2222';
// Comparison column accents: Deathmatch red, Expedition cyan, Extraction orange.
const COLUMN_ACCENTS = [RED, CYAN, ORANGE];

export const metadata = {
  title: { absolute: PAGE_TITLE },
  description: QUICK_ANSWER,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: PAGE_TITLE,
    description: QUICK_ANSWER,
    url: PAGE_URL,
    siteName: 'Cybernetic Punks',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    site: '@Cybernetic87250',
    title: PAGE_TITLE,
    description: QUICK_ANSWER,
  },
};

// A source badge: the label text is always shown; the color only repeats it.
function Badge({ badge }) {
  return (
    <span data-badge={badge.key} style={{ display: 'inline-block', fontFamily: 'monospace', fontSize: 9, fontWeight: 700, letterSpacing: 1.2, color: badge.color, background: badge.color + '14', border: '1px solid ' + badge.color + '55', borderRadius: 2, padding: '2px 6px', marginRight: 6, lineHeight: 1.4, whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{badge.label}</span>
  );
}

function Badges({ rows }) {
  return <>{badgesForRows(rows).map(function (b) { return <Badge key={b.key} badge={b} />; })}</>;
}

// The badge legend (hero and above the how-we-know table).
function Legend() {
  return (
    <p data-legend="" style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.55)', lineHeight: 1.9, maxWidth: 900, margin: '12px 0 0' }}>
      {LEGEND.map(function (l) {
        return <span key={l.badge} style={{ marginRight: 14, display: 'inline-block' }}><Badge badge={BADGES[l.badge]} />{l.text}</span>;
      })}
      <a href="#how-we-know" style={{ color: 'rgba(0,212,255,0.75)', textDecoration: 'none', whiteSpace: 'nowrap' }}>See how we know each fact &rarr;</a>
    </p>
  );
}

// Image frame (Brief 545 Amendment 1): a 1px border and a faint OUTER glow (box-shadow only, no inner shadow),
// rounded 3px, deep background while loading. No opacity, filter, blend mode, mask, overlay or text on the image.
const FRAME_RED = 'rgba(255,34,34,0.28)';
const FRAME_NEUTRAL = 'rgba(255,255,255,0.12)';

// An image slot. Renders NOTHING unless the slot is valid and of the requested kind
// (see lib/marathon/deathmatchImages.js). Never shown wider than displayWidth(slot).
function SlotFigure({ id, eager, kind, accent }) {
  var s = validSlot(SLOTS, id, kind);
  if (!s) return null;
  var maxW = displayWidth(s);
  var glow = accent === 'red' ? FRAME_RED : FRAME_NEUTRAL;
  return (
    <figure data-slot={s.id} data-kind={s.kind} style={{ margin: 0, maxWidth: maxW, width: '100%' }}>
      <img
        src={s.src}
        alt={s.alt}
        width={s.width}
        height={s.height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        style={{ display: 'block', width: '100%', maxWidth: maxW, height: 'auto', border: '1px solid ' + glow, borderRadius: 3, background: DEEP_BG, boxShadow: '0 0 18px ' + glow }}
      />
      <figcaption style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', lineHeight: 1.5, marginTop: 6 }}>
        {s.caption ? <span style={{ display: 'block' }}>{s.caption}</span> : null}
        <span style={{ display: 'block', fontFamily: 'monospace', fontSize: 10.5, color: 'rgba(255,255,255,0.4)' }}>{'Credit: ' + s.credit}</span>
      </figcaption>
    </figure>
  );
}

// The point-scoring diagram: an original inline SVG (no external art) plus the steps as real HTML text.
function ScoringDiagram() {
  var stepNumbers = ['1', '2', '3'];
  return (
    <figure data-scoring="" style={{ margin: 0, background: CARD_BG, border: '1px solid ' + BORDER, borderRadius: 3, padding: '16px 18px', maxWidth: 1000 }}>
      <svg role="img" aria-labelledby="dm-scoring-title" viewBox="0 0 360 92" width="360" height="92" style={{ display: 'block', width: '100%', maxWidth: 360, height: 'auto', margin: '0 0 12px' }}>
        <title id="dm-scoring-title">{SCORING.title}</title>
        <line x1="58" y1="30" x2="152" y2="30" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
        <polygon points="152,24 162,30 152,36" fill="rgba(255,255,255,0.35)" />
        <line x1="198" y1="30" x2="292" y2="30" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
        <polygon points="292,24 302,30 292,36" fill="rgba(255,255,255,0.35)" />
        <circle cx="40" cy="30" r="18" fill="none" stroke={RED} strokeWidth="2" />
        <circle cx="180" cy="30" r="18" fill="none" stroke={CYAN} strokeWidth="2" />
        <circle cx="320" cy="30" r="18" fill={'#00ff88' + '22'} stroke="#00ff88" strokeWidth="2" />
        <text x="40" y="35" textAnchor="middle" fill="#fff" fontSize="14" fontFamily="monospace" fontWeight="700">{stepNumbers[0]}</text>
        <text x="180" y="35" textAnchor="middle" fill="#fff" fontSize="14" fontFamily="monospace" fontWeight="700">{stepNumbers[1]}</text>
        <text x="320" y="35" textAnchor="middle" fill="#fff" fontSize="14" fontFamily="monospace" fontWeight="700">{stepNumbers[2]}</text>
        <line x1="180" y1="48" x2="180" y2="72" stroke="rgba(255,255,255,0.3)" strokeWidth="2" strokeDasharray="4 3" />
        <rect x="168" y="72" width="24" height="16" rx="2" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" />
        <line x1="174" y1="76" x2="186" y2="84" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
        <line x1="186" y1="76" x2="174" y2="84" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
      </svg>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {SCORING.steps.map(function (s, i) {
          return (
            <li key={s.label} data-step={i + 1} style={{ flex: '1 1 220px', background: DEEP_BG, border: '1px solid ' + BORDER, borderRadius: 3, padding: '10px 12px' }}>
              <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 13, fontWeight: 800, color: '#fff', marginBottom: 6 }}>{stepNumbers[i] + '. ' + s.label}</div>
              <Badges rows={s.rows} />
            </li>
          );
        })}
      </ol>
      <div data-branch="" style={{ marginTop: 10, fontSize: 13, color: 'rgba(255,255,255,0.7)', borderLeft: '2px dashed rgba(255,255,255,0.3)', paddingLeft: 10 }}>
        <span style={{ marginRight: 8 }}>{SCORING.branch.label}</span><Badges rows={SCORING.branch.rows} />
      </div>
      <figcaption style={{ marginTop: 12, fontSize: 13, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6 }}>
        {SCORING.caption.map(function (c) {
          return <span key={c.text} data-caption-rows={c.rows.join(' ')} style={{ display: 'block', marginBottom: 4 }}><Badges rows={c.rows} />{c.text}</span>;
        })}
      </figcaption>
    </figure>
  );
}

export default function MarathonDeathmatchPage() {
  var article = articleRef(ARTICLE_URL);
  var hero = validSlot(SLOTS, 'hero', 'promo');
  var banner = validSlot(SLOTS, 'banner', 'promo');
  // Gameplay band takes gameplay slots only; the art band takes promo slots only.
  var shots = SHOT_IDS.filter(function (id) { return validSlot(SLOTS, id, 'gameplay'); });
  var arts = ART_IDS.filter(function (id) { return validSlot(SLOTS, id, 'promo'); });

  // ONE source list. Feeds the sources block; the JSON-LD cites only the bungie.net notes (no X link).
  var sources = [
    { key: 'notes', name: 'Bungie Update 1.3.0 patch notes', href: NOTES_URL, external: true, detail: 'bungie.net, December 8, 2026' },
    // Brief 590: the Update 1.3.0.1 notes, for the map rotation timer row only (URL supplied by Justin; not opened by us).
    { key: 'notes_1301', name: 'Bungie Update 1.3.0.1 patch notes', href: NOTES_1301_URL, external: true, detail: 'bungie.net, December 15, 2026' },
    { key: 'prelaunch', name: 'Future of Marathon, Part 2 (developer post)', href: SYMBIOSIS_PAGE, external: false, detail: 'December 1, 2026; summarized, with its original link, on our Symbiosis page' },
    { key: 'article', name: article.name, href: article.href, external: true, detail: 'X Article, publish date not stated; text checked from screenshots on 2026-12-09' },
    { key: 'operator', name: 'Our own in-game play (Justin)', href: null, external: false, detail: 'December 8, December 9 and December 16, 2026' },
    { key: 'devupdate', name: 'Bungie Dev Update: Nightfall Refresh and Symbiosis', href: DEV_UPDATE_SEP14_URL, external: true, detail: 'bungie.net, September 14, 2026; used for the Extraction column only' },
    { key: 'evolved', name: '‘' + EVOLVED_TITLE + '’ (Marathon, post on X)', href: EVOLVED_URL, external: true, detail: 'December 11, 2026, 8 AM PT; we used the Combat Director section, from the text Justin supplied on December 11 (we have not opened the post)' },
  ];

  var webPageSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: PAGE_TITLE,
    headline: PAGE_TITLE,
    description: QUICK_ANSWER,
    url: PAGE_URL,
    datePublished: DATE_PUBLISHED,
    dateModified: CONTENT_CHANGED,
    publisher: { '@type': 'Organization', name: 'Cybernetic Punks', url: 'https://cyberneticpunks.com' },
    isBasedOn: {
      '@type': 'CreativeWork',
      name: 'Marathon Update 1.3.0',
      url: NOTES_URL,
      publisher: { '@type': 'Organization', name: 'Bungie' },
    },
  };

  var sectionWrap = { padding: '0 24px 40px', maxWidth: 1100, margin: '0 auto' };
  var h2 = { fontFamily: 'Orbitron, monospace', fontSize: 'clamp(18px,2.6vw,24px)', fontWeight: 800, color: '#fff', letterSpacing: '-0.3px', margin: '0 0 6px' };
  var lede = { fontSize: 14, color: 'rgba(255,255,255,0.5)', lineHeight: 1.65, maxWidth: 780, margin: '0 0 18px' };
  var th = { textAlign: 'left', fontFamily: 'monospace', fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: 'rgba(255,255,255,0.45)', padding: '10px 12px', borderBottom: '1px solid ' + BORDER, verticalAlign: 'bottom' };
  var td = { fontSize: 13.5, color: 'rgba(255,255,255,0.78)', lineHeight: 1.5, padding: '10px 12px', borderBottom: '1px solid ' + BORDER, verticalAlign: 'top' };
  var tableWrap = { overflowX: 'auto', background: CARD_BG, border: '1px solid ' + BORDER, borderRadius: 3, maxWidth: 1000 };
  var linkStyle = { color: 'rgba(0,212,255,0.75)', textDecoration: 'none' };
  var btn = { display: 'inline-flex', alignItems: 'center', gap: 8, background: 'transparent', color: 'rgba(255,255,255,0.8)', border: '1px solid ' + BORDER, fontFamily: 'Orbitron, monospace', fontSize: 13, fontWeight: 700, padding: '10px 16px', borderRadius: 4, textDecoration: 'none' };

  var heroText = (
    <div style={{ minWidth: 0 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        <span style={{ fontFamily: 'monospace', fontSize: 9, fontWeight: 700, color: RED, background: RED + '14', border: '1px solid ' + RED + '40', borderRadius: 2, padding: '4px 11px', letterSpacing: 2 }}>PVP MODE</span>
        <span style={{ fontFamily: 'monospace', fontSize: 9, fontWeight: 700, color: ORANGE, background: ORANGE + '14', border: '1px solid ' + ORANGE + '40', borderRadius: 2, padding: '4px 11px', letterSpacing: 2 }}>BETA</span>
      </div>
      <h1 style={{ fontFamily: 'Orbitron, monospace', fontSize: 'clamp(30px,5.2vw,50px)', fontWeight: 900, letterSpacing: '-0.6px', lineHeight: 1.04, margin: '0 0 14px', maxWidth: 820 }}>
        {H1}
      </h1>
      <p data-quick-answer="" style={{ fontSize: 17, color: 'rgba(255,255,255,0.78)', lineHeight: 1.6, maxWidth: 780, margin: '0 0 8px', fontWeight: 500 }}>
        {QUICK_ANSWER}
      </p>
    </div>
  );

  return (
    <main style={{ background: BG, minHeight: '100vh', color: '#fff', paddingTop: 48, paddingBottom: 60, fontFamily: 'system-ui, sans-serif', overflowX: 'hidden' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(webPageSchema) }} />

      {/* Breadcrumb (visible only) */}
      <nav aria-label="Breadcrumb" style={{ padding: '12px 24px', maxWidth: 1100, margin: '0 auto', display: 'flex', gap: 8, fontSize: 10, letterSpacing: 1.5, fontFamily: 'monospace', fontWeight: 700 }}>
        <Link href="/marathon" style={{ color: 'rgba(255,255,255,0.4)', textDecoration: 'none' }}>MARATHON</Link>
        <span style={{ color: 'rgba(255,255,255,0.2)' }}>/</span>
        <span style={{ color: 'rgba(255,255,255,0.8)' }}>DEATHMATCH (BETA)</span>
      </nav>

      {/* HERO + QUICK ANSWER + SUMMARY TILES (the hero image renders only when its slot is filled) */}
      <section style={{ padding: '20px 24px 32px', maxWidth: 1100, margin: '0 auto' }}>
        {hero ? (
          <div data-hero-grid="" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: 24, alignItems: 'start' }}>
            {heroText}
            <SlotFigure id="hero" kind="promo" accent="red" eager />
          </div>
        ) : heroText}

        <div data-tiles="" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginTop: 20, maxWidth: 1000 }}>
          {TILES.map(function (t) {
            return (
              <div key={t.value} data-tile={t.value} style={{ background: CARD_BG, border: '1px solid ' + BORDER, borderTop: '2px solid ' + RED, borderRadius: '0 0 3px 3px', padding: '14px 14px 12px', minWidth: 0 }}>
                <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 'clamp(18px,3vw,24px)', fontWeight: 900, color: '#fff', lineHeight: 1.15, marginBottom: 4, overflowWrap: 'anywhere' }}>{t.value}</div>
                <div style={{ fontFamily: 'monospace', fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', marginBottom: 8 }}>{t.label}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}><Badges rows={t.rows} /></div>
              </div>
            );
          })}
        </div>
        <Legend />

        <p style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6, maxWidth: 780, margin: '16px 0 0' }}>
          Source: <a href={NOTES_URL} target="_blank" rel="noreferrer" style={linkStyle}>Bungie Update 1.3.0 patch notes</a>. Every fact below is listed with its source in the table that follows.
        </p>
      </section>

      {/* POINT-SCORING DIAGRAM (after the tiles: the rules summary, then how a point is scored) */}
      <section style={sectionWrap}>
        <h2 style={h2}>How a point is scored</h2>
        <ScoringDiagram />
      </section>

      {/* HOW WE KNOW IT */}
      <section style={sectionWrap}>
        <h2 id="how-we-know" style={h2}>How we know it</h2>
        <p style={lede}>Each fact on this page, where it comes from, and what kind of source it is. Developer plans are listed as plans.</p>
        <Legend />
        <div style={Object.assign({}, tableWrap, { marginTop: 12 })}>
          <table data-how-we-know="" style={{ width: '100%', borderCollapse: 'collapse', minWidth: 680 }}>
            <thead>
              <tr>
                <th style={th}>Fact</th>
                <th style={th}>Source</th>
                <th style={th}>Source type</th>
                <th style={th}>Date</th>
              </tr>
            </thead>
            <tbody>
              {HOW_WE_KNOW.map(function (r) {
                return (
                  <tr key={r.id} data-row={r.id}>
                    <td style={td}>{r.fact}</td>
                    <td style={td}>{r.source}</td>
                    <td style={td}><Badge badge={badgeForType(r.type)} />{SOURCE_TYPES[r.type]}</td>
                    <td style={td}>{r.date}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6, maxWidth: 780, margin: '14px 0 0' }}>{AGREEMENT_LINE}</p>
      </section>

      {/* COMPARISON (kept as a table; styling only) */}
      <section style={sectionWrap}>
        <h2 style={h2}>Deathmatch Beta vs Expedition vs Extraction</h2>
        <div style={tableWrap}>
          <table data-comparison="" style={{ width: '100%', borderCollapse: 'collapse', minWidth: 560 }}>
            <thead>
              <tr>
                <th style={th}></th>
                {COMPARISON_COLUMNS.map(function (c, i) {
                  return <th key={c} style={Object.assign({}, th, { color: COLUMN_ACCENTS[i], fontSize: 11, borderBottom: '2px solid ' + COLUMN_ACCENTS[i], padding: '12px 14px' })}>{c}</th>;
                })}
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map(function (row, ri) {
                var zebra = ri % 2 === 1 ? { background: 'rgba(255,255,255,0.025)' } : {};
                return (
                  <tr key={row.label} style={zebra}>
                    <th scope="row" style={Object.assign({}, td, { fontWeight: 800, color: '#fff', fontFamily: 'Orbitron, monospace', fontSize: 12.5, padding: '12px 14px', borderRight: '1px solid ' + BORDER })}>{row.label}</th>
                    {row.cells.map(function (cell, i) { return <td key={i} style={Object.assign({}, td, { padding: '12px 14px' })}>{cell.text}</td>; })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6, maxWidth: 780, margin: '12px 0 0' }}>{COMPARISON_SOURCE}</p>
        <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6, maxWidth: 780, margin: '10px 0 0' }}>
          For PvP fundamentals in Extraction, see our <Link href="/marathon/guides/pvp" style={linkStyle}>Marathon PvP guides</Link>. For Expedition, see our <Link href="/marathon/pve" style={linkStyle}>Marathon PvE page</Link>.
        </p>
      </section>

      {/* PROMOTIONAL BANNER (no heading; renders only when the banner slot is a valid promo slot) */}
      {banner ? (
        <section data-banner="" style={sectionWrap}>
          <SlotFigure id="banner" kind="promo" />
        </section>
      ) : null}

      {/* TEAM DEATHMATCH POWER WEAPONS (names only; no stats, numbers or tiers) */}
      <section style={sectionWrap}>
        <h2 style={h2}>Team Deathmatch power weapons</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, marginTop: 12, maxWidth: 1000 }}>
          {POWER_WEAPONS.map(function (w) {
            return (
              <div key={w.name} data-weapon={w.name} style={{ background: CARD_BG, border: '1px solid ' + BORDER, borderTop: '2px solid ' + ORANGE, borderRadius: '0 0 3px 3px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                <SlotFigure id={w.slot} kind="gameplay" />
                <div style={{ fontFamily: 'Orbitron, monospace', fontSize: 15, fontWeight: 800, color: '#fff' }}>{w.name}</div>
                <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{POWER_WEAPON_LINE}</div>
                <div><Badges rows={w.rows} /></div>
                {w.href ? <Link href={w.href} style={Object.assign({}, linkStyle, { fontSize: 13 })}>See the base weapon &rarr;</Link> : null}
              </div>
            );
          })}
        </div>
        <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.45)', lineHeight: 1.6, maxWidth: 780, margin: '12px 0 0' }}>{POWER_WEAPON_NOTE}</p>
      </section>

      {/* VISIBLE Q&A (visible text only; no structured data for it, doctrine A1) */}
      <section style={sectionWrap}>
        <h2 style={h2}>Questions and answers</h2>
        <div style={{ display: 'grid', gap: 8, maxWidth: 820, marginTop: 12 }}>
          {QA.map(function (item) {
            return (
              <div key={item.q} data-qa="" style={{ background: CARD_BG, border: '1px solid ' + BORDER, borderRadius: 2, padding: '14px 16px' }}>
                <h3 style={{ fontSize: 14, fontWeight: 800, color: '#fff', margin: '0 0 6px', lineHeight: 1.4 }}>{item.q}</h3>
                <p style={{ margin: 0, fontSize: 13.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.65 }}>{item.a}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* FROM THE MATCH (renders only when at least one shot slot is filled) */}
      {shots.length > 0 ? (
        <section data-shots="" style={sectionWrap}>
          <h2 style={h2}>From the match</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 14, marginTop: 12 }}>
            {shots.map(function (id) { return <SlotFigure key={id} id={id} kind="gameplay" />; })}
          </div>
        </section>
      ) : null}

      {/* MARATHON ART (promo slots only; renders only when at least one art slot is valid) */}
      {arts.length > 0 ? (
        <section data-art="" style={sectionWrap}>
          <h2 style={h2}>Marathon art</h2>
          <p style={lede}>Promotional art from Bungie. These images are not gameplay from Deathmatch.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 16, alignItems: 'start' }}>
            {arts.map(function (id) { return <SlotFigure key={id} id={id} kind="promo" />; })}
          </div>
        </section>
      ) : null}

      {/* DEVELOPER-STATED PLANS (timeline) */}
      <section style={sectionWrap}>
        <h2 style={h2}>Developer-stated plans</h2>
        <p style={lede}>These are plans the developers described. They are not confirmed features, and we have not seen them in game, except the 45-minute map rotation we saw on December 16.</p>
        <div data-plans="" style={{ background: DEEP_BG, border: '1px solid ' + BORDER, borderLeft: '3px solid ' + ORANGE, borderRadius: '0 3px 3px 0', padding: '16px 18px', maxWidth: 820 }}>
          <div style={{ fontFamily: 'monospace', fontSize: 9, fontWeight: 700, color: ORANGE, letterSpacing: 2, marginBottom: 12, lineHeight: 1.6 }}>{'SOURCE TYPES: ' + planSourceTypes().map(function (t) { return SOURCE_TYPES[t].toUpperCase(); }).join('; ')}</div>
          <ol data-timeline="" style={{ listStyle: 'none', margin: 0, padding: '0 0 0 22px', borderLeft: '2px dashed rgba(255,136,0,0.45)', display: 'flex', flexDirection: 'column', gap: 14 }}>
            {PLANS.map(function (p) {
              return (
                <li key={p.text} style={{ position: 'relative', fontSize: 14, color: 'rgba(255,255,255,0.75)', lineHeight: 1.55 }}>
                  <span aria-hidden="true" style={{ position: 'absolute', left: -29, top: 5, width: 12, height: 12, borderRadius: '50%', background: DEEP_BG, border: '2px solid ' + ORANGE }} />
                  <span style={{ display: 'block', fontFamily: 'monospace', fontSize: 9, fontWeight: 700, letterSpacing: 1.5, color: ORANGE, marginBottom: 2 }}>{PLAN_TAG + ' · ' + p.when.toUpperCase()}</span>
                  {p.text}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* WHAT WE DO NOT KNOW YET */}
      <section style={sectionWrap}>
        <h2 style={h2}>What we do not know yet</h2>
        <div style={{ background: CARD_BG, border: '1px solid ' + BORDER, borderLeft: '3px solid rgba(255,255,255,0.25)', borderRadius: '0 3px 3px 0', padding: '18px 20px', maxWidth: 820 }}>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {UNKNOWNS.map(function (u) {
              return (
                <li key={u} style={{ fontSize: 14, color: 'rgba(255,255,255,0.75)', lineHeight: 1.55 }}>
                  <span style={{ fontFamily: 'monospace', fontSize: 9, fontWeight: 700, color: 'rgba(255,255,255,0.35)', letterSpacing: 1, marginRight: 8 }}>TBD</span>{u}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* RELATED */}
      <section style={sectionWrap}>
        <h2 style={h2}>Related</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
          <Link href="/marathon/guides/pvp" style={btn}>Marathon PvP guides &rarr;</Link>
          <Link href="/marathon/pve" style={btn}>Marathon PvE (Expedition) &rarr;</Link>
          <Link href="/marathon/nightfall" style={btn}>Nightfall Refresh &rarr;</Link>
        </div>
      </section>

      {/* SOURCES + freshness */}
      <section style={{ padding: '0 24px 20px', maxWidth: 1100, margin: '0 auto' }}>
        <div data-sources="" style={{ background: DEEP_BG, border: '1px solid ' + BORDER, borderRadius: 3, padding: '14px 18px', maxWidth: 820 }}>
          <div style={{ fontFamily: 'monospace', fontSize: 9, fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: 2, marginBottom: 8 }}>SOURCES</div>
          {sources.map(function (s) {
            var name = s.href
              ? (s.external
                ? <a href={s.href} target="_blank" rel="noreferrer" style={linkStyle}>{s.name}</a>
                : <Link href={s.href} style={linkStyle}>{s.name}</Link>)
              : <span style={{ color: 'rgba(255,255,255,0.75)' }}>{s.name}</span>;
            return (
              <div key={s.key} data-source={s.key} style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.55)', lineHeight: 1.6 }}>
                {name} &mdash; {s.detail}
              </div>
            );
          })}
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginTop: 10, lineHeight: 1.5 }}>
            {CHECKED_LINE}
          </div>
        </div>
      </section>

      {/* CHANGE LOG */}
      <section style={{ padding: '0 24px 20px', maxWidth: 1100, margin: '0 auto' }}>
        <div data-change-log="" style={{ maxWidth: 820 }}>
          <div style={{ fontFamily: 'monospace', fontSize: 9, fontWeight: 700, color: 'rgba(255,255,255,0.4)', letterSpacing: 2, margin: '8px 0' }}>CHANGE LOG</div>
          {CHANGE_LOG.map(function (c) {
            return (
              <div key={c.date + c.text} style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', lineHeight: 1.6 }}>
                <strong style={{ color: 'rgba(255,255,255,0.7)' }}>{c.date}</strong>: {c.text}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
