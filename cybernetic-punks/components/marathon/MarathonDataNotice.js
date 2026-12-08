// components/marathon/MarathonDataNotice.js
// Brief 529: the one shared notice for every surface that shows a Marathon build (advisor input, result
// and standard-build fallback, /marathon/builds, /marathon/tools/build/[shell] and its weapon variants).
// The text and the on/off switch live in lib/marathon/dataNotice.js; with active false this renders
// nothing anywhere. Written with createElement instead of JSX so it can be imported directly by both
// server and client components and by plain node tests. Visible text only, no structured data.
import { createElement } from 'react';
import { MARATHON_DATA_NOTICE } from '@/lib/marathon/dataNotice';

export default function MarathonDataNotice({ style }) {
  if (!MARATHON_DATA_NOTICE.active) return null;
  return createElement('div', {
    role: 'note',
    'data-marathon-data-notice': MARATHON_DATA_NOTICE.patch,
    style: Object.assign({
      padding: '11px 15px',
      background: 'rgba(255,136,0,0.06)',
      border: '1px solid rgba(255,136,0,0.25)',
      borderLeft: '3px solid #ff8800',
      borderRadius: '0 3px 3px 0',
      fontSize: 12.5,
      color: 'rgba(255,255,255,0.75)',
      lineHeight: 1.6,
      fontFamily: 'system-ui, sans-serif',
    }, style || {}),
  }, MARATHON_DATA_NOTICE.text);
}
