// components/marathon/ProvenanceBadge.js
// Presentational provenance badge for Marathon's OWN entity pages (weapon/shell detail). Renders a
// CLEAN, already-derived badge ({ label, tier }) next to the stat block -- the visible "surface the
// moat" trust signal promised on /methodology.
//
// IMPORTANT: the badge is derived in the SERVER component (page.js) via lib/marathon/provenanceBadge
// and passed in pre-derived; the raw verified_source string is NOT passed to this client component.
// That keeps the internal string ("(Justin)", "docs/HANDOFF.md", correction-history) out of the
// serialized client-prop payload in the page HTML entirely -- not just out of the visible render.
//
// This is Marathon-scoped and is NOT the shared game template (components/game/GameArsenal.js) used
// by bodycam/wardogs -- editing here cannot affect those. The "Partially verified" state is the
// 'partial' tier, the mark the /methodology legend calls Mixed, so its colour is read from the shared
// tier (CONFIDENCE_TIERS), not a constant of its own: the chip and the legend cannot drift apart
// (Brief 579; it used GameArsenal's amber #ffb400 before). Full "Verified" keeps the site's confirmed
// green. Styling matches Marathon's existing status pills (mono, 9px, uppercase) so it belongs on the
// page. Pure render, no state, no DB.

// The per-tier ICON comes from the SHARED confidence-tier source (components/network/confidenceTiers)
// -- the SAME mark the /methodology legend explains, so the badge and its explanation can't drift.
// It inherits the badge's text color (currentColor), so verified reads green and partial reads the
// Mixed colour.
import { TierIcon, CONFIDENCE_TIERS } from '@/components/network/confidenceTiers';

// One line by default. Below 414px the label may wrap to two lines so the chip fits its row on
// phones (the longest label is about 296px); alignItems center keeps the icon centred on both
// lines. white-space lives in this rule, not the inline style, so the media rule can override it.
var CHIP_CSS =
  '.prov-chip{white-space:nowrap}' +
  '@media (max-width:413.98px){.prov-chip{white-space:normal}}';

// '#rrggbb' -> 'rgba(r,g,b,a)', so the tint and border follow the shared colour at the same alphas.
function rgba(hex, a) {
  var n = parseInt(String(hex).slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
var MIXED = CONFIDENCE_TIERS.filter(function (t) { return t.key === 'partial'; })[0].color;

var TONES = {
  verified: { fg: '#00ff88', bg: 'rgba(0,255,136,0.10)', bd: 'rgba(0,255,136,0.28)' },
  partial:  { fg: MIXED, bg: rgba(MIXED, 0.10), bd: rgba(MIXED, 0.30) }, // the shared Mixed tier colour
};

export default function ProvenanceBadge({ badge }) {
  if (!badge || !badge.label) return null; // honest-null: nothing to show when the row isn't verified

  var tone = TONES[badge.tier] || TONES.verified;
  // The <style> is a Fragment-level sibling (as in ArticleProvenanceBadge): display:none, so it
  // takes no space in the flex row.
  return (
    <>
      <style>{CHIP_CSS}</style>
      <span
        className="prov-chip"
        title={badge.label}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          fontFamily: 'monospace', fontSize: 9, fontWeight: 700, letterSpacing: 2,
          textTransform: 'uppercase', color: tone.fg,
          background: tone.bg, border: '1px solid ' + tone.bd, borderRadius: 2,
          padding: '4px 10px',
        }}
      >
        <TierIcon tier={badge.tier} size={11} />
        {badge.label}
      </span>
    </>
  );
}
