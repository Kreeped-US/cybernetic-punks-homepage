// app/marathon/modes/deathmatch/opengraph-image.js
// Shareable OG card for /marathon/modes/deathmatch (Brief 539). Reuses the shared Marathon section card, the
// same lib /marathon/pve uses. The card text is the page H1 only; no claim beyond the page text.
import { marathonSectionCard } from '@/lib/og/marathonSection';

export const runtime = 'nodejs';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'Marathon Deathmatch (Beta) | Cybernetic Punks';

export default function Image() {
  return marathonSectionCard('Marathon Deathmatch (Beta)');
}
