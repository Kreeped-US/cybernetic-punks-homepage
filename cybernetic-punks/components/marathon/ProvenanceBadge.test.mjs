// components/marathon/ProvenanceBadge.test.mjs
// Brief 237: the Marathon source chip was white-space nowrap, so its longest label (about 296px with padding)
// pushed weapon and shell pages wider than a 360px phone. It now keeps one line by default and may wrap only
// below 414px. Pins the class, the default nowrap rule, the media rule, and that nowrap left the inline style.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const src = readFileSync(path.resolve('components/marathon/ProvenanceBadge.js'), 'utf8');

test('the chip carries the prov-chip class and emits its rules', () => {
  assert.ok(src.includes('className="prov-chip"'));
  assert.ok(src.includes('<style>{CHIP_CSS}</style>'));
});

test('nowrap stays the default', () => {
  assert.ok(src.includes("'.prov-chip{white-space:nowrap}'"));
});

test('the label may wrap only below 414px', () => {
  assert.ok(src.includes("'@media (max-width:413.98px){.prov-chip{white-space:normal}}'"));
});

test('white-space is not set inline, so the media rule can apply', () => {
  assert.ok(!/whiteSpace/.test(src));
});

test('the icon stays centred on two lines', () => {
  assert.ok(src.includes("display: 'inline-flex', alignItems: 'center', gap: 6,"));
});

// Brief 579: the "Partially verified" chip (tier 'partial') takes its colour from the shared Mixed tier in
// components/network/confidenceTiers.js, the same value the /methodology and /about legends use, so the two cannot
// drift. The verified chip keeps its own green.
import { loadComponent, render } from '../../lib/games/jsxHarness.test-helper.mjs';

async function loadBadge(tiers) {
  const stub = 'export const CONFIDENCE_TIERS = ' + JSON.stringify(tiers) + ';\nexport function TierIcon() { return null; }\n';
  return (await loadComponent('components/marathon/ProvenanceBadge.js', { stubs: { '@/components/network/confidenceTiers': stub } })).default;
}
const rgbaOf = (hex, a) => { const n = parseInt(hex.slice(1), 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };

test('the partial chip colour equals the Mixed tier colour', async () => {
  const { CONFIDENCE_TIERS } = await loadComponent('components/network/confidenceTiers.js');
  const mixed = CONFIDENCE_TIERS.find((t) => t.key === 'partial');
  assert.equal(mixed.label, 'Mixed');
  const Badge = await loadBadge(CONFIDENCE_TIERS);
  const html = render(Badge, { badge: { label: 'Partially verified', tier: 'partial' } });
  assert.ok(html.includes('color:' + mixed.color), html);
  assert.ok(html.includes('background:' + rgbaOf(mixed.color, 0.1)), html);
  assert.ok(html.includes('border:1px solid ' + rgbaOf(mixed.color, 0.3)), html);
  assert.ok(!/ffb400|255,180,0/i.test(html), 'no amber left on the partial chip');
  assert.ok(!/'#ffb400'|255,180,0/i.test(src), 'no amber constant left in the component');
});

test('the partial chip follows the shared colour, not a constant of its own', async () => {
  const Badge = await loadBadge([{ key: 'verified', color: '#00ff88' }, { key: 'partial', color: '#123456' }]);
  const html = render(Badge, { badge: { label: 'Partially verified', tier: 'partial' } });
  assert.ok(html.includes('color:#123456'), html);
});

test('the verified chip keeps its green', async () => {
  const { CONFIDENCE_TIERS } = await loadComponent('components/network/confidenceTiers.js');
  const Badge = await loadBadge(CONFIDENCE_TIERS);
  const html = render(Badge, { badge: { label: 'Verified', tier: 'verified' } });
  assert.ok(html.includes('color:#00ff88'), html);
  assert.ok(html.includes('background:rgba(0,255,136,0.10)'), html);
  assert.ok(html.includes('border:1px solid rgba(0,255,136,0.28)'), html);
});
