// components/marathon/UpdateNotice.js
// Brief 548: the one shared "Update 1.3.0" notice for pages written before Marathon Update 1.3.0. The text and the
// on/off switch live in lib/marathon/updateNotices.js (keyed by page path or feed_items id); with no active
// notice for the key this renders nothing. Rendered in the server HTML above the page's main content.
// Written with createElement (like MarathonDataNotice) so plain node tests can render it. Visible text only, no
// structured data, no client JavaScript. Design tokens match MarathonDataNotice.
import { createElement as h } from 'react';
import { findUpdateNotice, noticeLabel, NOTICE_LEAD, NOTICE_FOOTER, UPDATE_NOTES_URL } from '@/lib/marathon/updateNotices';

export default function UpdateNotice({ noticeKey, style }) {
  var n = findUpdateNotice(noticeKey);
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
    h('p', { style: { margin: '0 0 6px' } }, NOTICE_LEAD),
    h('ul', { style: { margin: '0 0 8px', paddingLeft: 18 } },
      n.items.slice(0, 3).map(function (it, i) { return h('li', { key: i, style: { marginBottom: 3 } }, it.text); })),
    h('p', { style: { margin: '0 0 2px', fontSize: 12, color: 'rgba(255,255,255,0.6)' } },
      'Source: ', h('a', { href: UPDATE_NOTES_URL, target: '_blank', rel: 'noreferrer', style: { color: 'rgba(0,212,255,0.8)', textDecoration: 'none' } }, 'Bungie Update 1.3.0 patch notes')),
    h('p', { style: { margin: 0, fontSize: 12, color: 'rgba(255,255,255,0.5)' } }, NOTICE_FOOTER));
}
