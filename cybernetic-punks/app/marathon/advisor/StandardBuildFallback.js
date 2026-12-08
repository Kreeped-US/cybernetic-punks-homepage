'use client';
// Shown on the advisor page when a signed-out generate was not run (Brief 499): the stored standard build
// for the chosen shell, inline, with its confidence label and no date. No model call, no error wording.
import Link from 'next/link';
import BuildLabelNote from '@/components/marathon/BuildLabelNote';
import BuildView from '@/app/marathon/tools/build/[shell]/BuildView';
import MarathonDataNotice from '@/components/marathon/MarathonDataNotice';

export default function StandardBuildFallback({ shell, limit, build, label, accent, onSignIn }) {
  const dailyLimit = limit === 'visitor' || limit === 'global';
  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ padding: '14px 16px', background: 'rgba(255,136,0,0.07)', border: '1px solid rgba(255,136,0,0.3)', borderLeft: '3px solid #ff8800', borderRadius: '0 3px 3px 0', marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.82)', lineHeight: 1.6, marginBottom: 12 }}>
          {build ? 'This is the standard ' + shell + ' build. It does not use your other choices. ' : ''}
          {dailyLimit
            ? 'The daily limit for signed-out builds was reached. Free accounts can generate more.'
            : 'Signed-out builds are not available right now. Free accounts can still generate.'}
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link href="/join?intent=marathon" onClick={onSignIn} style={{ padding: '10px 18px', background: '#ff8800', color: '#121418', borderRadius: 2, fontSize: 11, fontWeight: 800, letterSpacing: 1, textDecoration: 'none' }}>Sign in free &rarr;</Link>
          {!build && (
            <Link href={'/marathon/tools/build/' + shell.toLowerCase()} style={{ padding: '10px 18px', background: 'transparent', color: '#ff8800', border: '1px solid rgba(255,136,0,0.4)', borderRadius: 2, fontSize: 11, fontWeight: 800, letterSpacing: 1, textDecoration: 'none' }}>See the standard {shell} build &rarr;</Link>
          )}
        </div>
      </div>
      {/* Brief 529: a stored build is never shown without the 1.3.0 data notice. */}
      {build && <MarathonDataNotice style={{ marginBottom: 12 }} />}
      {build && <BuildLabelNote label={label} />}
      {build && <BuildView build={build} accent={accent} />}
    </div>
  );
}
