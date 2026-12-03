// app/marathon/advisor/AdvisorAnon.test.mjs
// Brief 499: what a signed-out visitor sees when a generate was not run. Rendered through the JSX harness.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadComponent, render } from '../../../lib/games/jsxHarness.test-helper.mjs';

let Fallback;
before(async () => {
  Fallback = (await loadComponent('app/marathon/advisor/StandardBuildFallback.js', { stubs: {
    '@/components/marathon/BuildLabelNote': "export default function N({ label, checkedPhrase }) { return label ? 'LABEL' + (checkedPhrase || '') : null; }\n",
    '@/app/marathon/tools/build/[shell]/BuildView': "export default function V({ build, label }) { return 'VIEW ' + build.build_name + (label ? ' DATED' : ''); }\n",
  } })).default;
});
const SRC = readFileSync(path.resolve('app/marathon/advisor/AdvisorClient.js'), 'utf8');

test('daily limit: the standard build inline, its label without a date, plain wording', () => {
  for (const limit of ['visitor', 'global']) {
    const html = render(Fallback, { shell: 'Thief', limit, build: { build_name: 'Std' }, label: {} });
    assert.ok(html.includes('This is the standard Thief build. It does not use your other choices.'));
    assert.ok(html.includes('The daily limit for signed-out builds was reached. Free accounts can generate more.'));
    assert.ok(html.includes('LABELVIEW Std') && !html.includes('DATED'));
    assert.ok(!/error|failed/i.test(html));
  }
});

test('other blocks do not claim the daily limit was reached', () => {
  for (const limit of ['burst', 'unavailable', null]) {
    assert.ok(!render(Fallback, { shell: 'Thief', limit, build: { build_name: 'Std' } }).includes('daily limit'));
  }
});

test('no stored build: a link to the standard build page, not a dead end', () => {
  const html = render(Fallback, { shell: 'Thief', limit: 'visitor', build: null });
  assert.ok(html.includes('href="/marathon/tools/build/thief"'));
  assert.ok(!html.includes('This is the standard'));
});

test('the old sign-in wall notice is gone and the new one is in place', () => {
  assert.ok(!SRC.includes('Personalized builds need a free account'));
  assert.ok(SRC.includes('Signed-out builds are limited to 3 a day.'));
  assert.ok(SRC.includes('Generated for you now. Signed-out builds are limited to 3 a day, and a free account removes that limit.'));
});
