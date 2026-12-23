// components/marathon/RangeOpticNotice.js
// Brief 588: the dated Update 1.3.0.1 Range notice on the Magnum MC and M77 Assault Rifle weapon pages. The text and
// the on/off switch live in lib/marathon/updateNotices.js (RANGE_OPTIC_NOTICE); for any other key this renders
// nothing. Same look as UpdateNotice. Visible text only, no structured data, no client JavaScript, no badge change.
import { createElement as h } from 'react';
import { findRangeOpticNotice, noticeLabel } from '@/lib/marathon/updateNotices';

export default function RangeOpticNotice({ noticeKey, style }) {
  var n = findRangeOpticNotice(noticeKey);
  if (!n) return null;
  return h('div', {
    role: 'note',
    'data-update-notice': n.patch,
    style: Object.assign({
      padding: '12px 16px',
      background: 'rgba(255,136,0,0.06)',
      border: '1px solid rgba(255,136,0,0.25)',
      borderLeft: '3px solid #ff8800',
      borderRadius: '0 3px 3px 0',
      fontSize: 13,
      color: 'rgba(255,255,255,0.78)',
      lineHeight: 1.6,
      fontFamily: 'system-ui, sans-serif',
    }, style || {}),
  },
    h('div', { style: { fontFamily: 'monospace', fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: '#ff8800', marginBottom: 6 } }, noticeLabel(n.since)),
    h('p', { style: { margin: 0 } }, n.text));
}
