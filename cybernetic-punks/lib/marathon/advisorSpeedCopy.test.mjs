// lib/marathon/advisorSpeedCopy.test.mjs
// Brief 510: a custom advisor build takes about a minute, and the generator does not read the tier list
// (Brief 494), so the pages that link to it must not promise a build "in seconds" or one "tuned to the
// current meta". The patterns are tied to the advisor wording; other uses of "seconds" are fine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const FILES = [
  'app/marathon/builds/page.js',
  'app/marathon/guides/shells/[name]/page.js',
  'app/marathon/intel/page.js',
  'app/marathon/meta/MetaClient.js',
];
const OLD_CLAIMS = [
  /(loadout|implants|playstyle)\s+in\s+seconds/i,
  /in\s+seconds\s+based\s+on/i,
  /tuned\s+to\s+(the\s+)?current\s+meta/i,
];

for (const file of FILES) {
  test(file + ': no old advisor speed or current-meta claim', () => {
    const src = readFileSync(path.resolve(file), 'utf8');
    for (const claim of OLD_CLAIMS) assert.ok(!claim.test(src), String(claim));
    assert.ok(src.includes('A custom build takes about a minute'));
  });
}
