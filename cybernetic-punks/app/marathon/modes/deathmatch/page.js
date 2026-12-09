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

import Link from 'next/link';
import { safeJsonLd } from '@/lib/security/safeJsonLd';
import {
  FACTS_UPDATED, CONTENT_CHANGED, DATE_PUBLISHED, ARTICLE_URL, PAGE_URL, PAGE_TITLE, H1, NOTES_URL,
  SYMBIOSIS_PAGE, DEV_UPDATE_SEP14_URL, SOURCE_TYPES, QUICK_ANSWER, HOW_WE_KNOW, AGREEMENT_LINE,
  COMPARISON_COLUMNS, COMPARISON, COMPARISON_SOURCE, QA, PLANS, UNKNOWNS, CHANGE_LOG, articleRef,
} from '@/lib/marathon/deathmatch';

// --- design tokens (match app/marathon/pve/page.js) ---
const BG = '#121418';
const CARD_BG = '#1a1d24';
const DEEP_BG = '#0e1014';
const BORDER = '#22252e';
const ORANGE = '#ff8800'; // the GAME MODES accent (shared with Vault Breaker and the PvE hub)
const CYAN = '#00d4ff';
const RED = '#ff2222';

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

export default function MarathonDeathmatchPage() {
  var article = articleRef(ARTICLE_URL);

  // ONE source list. Feeds the sources block; the JSON-LD cites only the bungie.net notes (no X link).
  var sources = [
    { key: 'notes', name: 'Bungie Update 1.3.0 patch notes', href: NOTES_URL, external: true, detail: 'bungie.net, December 8, 2026' },
    { key: 'prelaunch', name: 'Future of Marathon, Part 2 (developer post)', href: SYMBIOSIS_PAGE, external: false, detail: 'December 1, 2026; summarized, with its original link, on our Symbiosis page' },
    { key: 'article', name: article.name, href: article.href, external: true, detail: 'publish date not stated; operator-supplied screenshots, 2026-12-09' },
    { key: 'operator', name: 'In-game play by the operator (Justin)', href: null, external: false, detail: 'December 8 to December 9, 2026' },
    { key: 'devupdate', name: 'Bungie Dev Update: Nightfall Refresh and Symbiosis', href: DEV_UPDATE_SEP14_URL, external: true, detail: 'bungie.net, September 14, 2026; used for the Extraction column only' },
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

  return (
    <main style={{ background: BG, minHeight: '100vh', color: '#fff', paddingTop: 48, paddingBottom: 60, fontFamily: 'system-ui, sans-serif' }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(webPageSchema) }} />

      {/* Breadcrumb (visible only) */}
      <nav aria-label="Breadcrumb" style={{ padding: '12px 24px', maxWidth: 1100, margin: '0 auto', display: 'flex', gap: 8, fontSize: 10, letterSpacing: 1.5, fontFamily: 'monospace', fontWeight: 700 }}>
        <Link href="/marathon" style={{ color: 'rgba(255,255,255,0.4)', textDecoration: 'none' }}>MARATHON</Link>
        <span style={{ color: 'rgba(255,255,255,0.2)' }}>/</span>
        <span style={{ color: 'rgba(255,255,255,0.8)' }}>DEATHMATCH (BETA)</span>
      </nav>

      {/* HERO + QUICK ANSWER */}
      <section style={{ padding: '20px 24px 32px', maxWidth: 1100, margin: '0 auto' }}>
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
        <p style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6, maxWidth: 780, margin: '16px 0 0' }}>
          Source: <a href={NOTES_URL} target="_blank" rel="noreferrer" style={linkStyle}>Bungie Update 1.3.0 patch notes</a>. Every fact below is listed with its source in the table that follows.
        </p>
      </section>

      {/* HOW WE KNOW IT */}
      <section style={sectionWrap}>
        <h2 style={h2}>How we know it</h2>
        <p style={lede}>Each fact on this page, where it comes from, and what kind of source it is. Developer plans are listed as plans.</p>
        <div style={tableWrap}>
          <table data-how-we-know="" style={{ width: '100%', borderCollapse: 'collapse' }}>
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
                    <td style={td}>{SOURCE_TYPES[r.type]}</td>
                    <td style={td}>{r.date}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6, maxWidth: 780, margin: '14px 0 0' }}>{AGREEMENT_LINE}</p>
      </section>

      {/* COMPARISON */}
      <section style={sectionWrap}>
        <h2 style={h2}>Deathmatch Beta vs Expedition vs Extraction</h2>
        <div style={tableWrap}>
          <table data-comparison="" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={th}></th>
                {COMPARISON_COLUMNS.map(function (c) { return <th key={c} style={th}>{c}</th>; })}
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map(function (row) {
                return (
                  <tr key={row.label}>
                    <th scope="row" style={Object.assign({}, td, { fontWeight: 700, color: '#fff' })}>{row.label}</th>
                    {row.cells.map(function (cell, i) { return <td key={i} style={td}>{cell.text}</td>; })}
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

      {/* DEVELOPER-STATED PLANS */}
      <section style={sectionWrap}>
        <h2 style={h2}>Developer-stated plans</h2>
        <p style={lede}>These are plans the developers described. They are not confirmed features, and we have not seen them in game.</p>
        <div data-plans="" style={{ background: DEEP_BG, border: '1px solid ' + BORDER, borderLeft: '3px solid ' + ORANGE, borderRadius: '0 3px 3px 0', padding: '16px 18px', maxWidth: 820 }}>
          <div style={{ fontFamily: 'monospace', fontSize: 9, fontWeight: 700, color: ORANGE, letterSpacing: 2, marginBottom: 8 }}>SOURCE TYPE: {SOURCE_TYPES.article.toUpperCase()}</div>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {PLANS.map(function (p) {
              return <li key={p.text} style={{ fontSize: 14, color: 'rgba(255,255,255,0.75)', lineHeight: 1.55 }}>{p.text}</li>;
            })}
          </ul>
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
            Checked against the sources on {FACTS_UPDATED}. The 3v3, 25-point and 5-second figures are the operator&rsquo;s in-game observations and are labelled that way above.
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
