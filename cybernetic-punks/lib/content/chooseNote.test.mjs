// lib/content/chooseNote.test.mjs
// Which note a NEXUS regrade stores. Run: node --test lib/content/chooseNote.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chooseNote } from './chooseNote.js';

const PREV = 'TTK 0.96s to 1.04s; crit multiplier cut.';

test('rule 1: an empty or missing proposal keeps the previous note', () => {
  for (const p of ['', '   ', '\n\t', null, undefined]) assert.equal(chooseNote(PREV, p), PREV);
});

test('rule 2: a "no change" proposal keeps the previous note', () => {
  for (const p of [
    'No change this patch.', 'No change.', 'No change', 'NO CHANGE', '  no change this patch.',
    'No kit change.', 'no KIT change; squad value holds.', 'No change; creator Expedition builds feature it.', 'No change in 1.4.0.',
  ]) assert.equal(chooseNote(PREV, p), PREV, p);
});

test('rule 2 only looks at the start of the proposal', () => {
  assert.equal(chooseNote(PREV, 'Damage 11 to 11.5; no change to falloff.'), 'Damage 11 to 11.5; no change to falloff.');
});

test('rule 3: a proposal with a four-part version number keeps the previous note', () => {
  assert.equal(chooseNote(PREV, 'No kit change in 1.3.0.1.'), PREV);
  assert.equal(chooseNote(PREV, 'Range fixed in 1.3.0.1.'), PREV);
  assert.equal(chooseNote(PREV, 'Damage up in 1.4.0.'), 'Damage up in 1.4.0.', 'a three-part version does not fire the rule');
  assert.equal(chooseNote(PREV, 'Damage 10.5 to 9; TTK 0.85s to 1.0s.'), 'Damage 10.5 to 9; TTK 0.85s to 1.0s.', 'decimals do not fire the rule');
});

test('rule 4: any other proposal replaces the previous note, trimmed', () => {
  assert.equal(chooseNote(PREV, 'Optic zoom no longer inflates Range; tier held.'), 'Optic zoom no longer inflates Range; tier held.');
  assert.equal(chooseNote(PREV, '  Damage 16 to 15.  '), 'Damage 16 to 15.');
});

test('no previous note: the proposal is returned unchanged, even "No change"', () => {
  for (const prev of ['', '   ', null, undefined]) {
    assert.equal(chooseNote(prev, 'No change'), 'No change');
    assert.equal(chooseNote(prev, 'No kit change in 1.3.0.1.'), 'No kit change in 1.3.0.1.');
    assert.equal(chooseNote(prev, ' New item. '), ' New item. ');
  }
  assert.equal(chooseNote(null, null), '', 'always a string');
});

test('the cron route sets the note through chooseNote and never assigns item.note directly', () => {
  const src = fs.readFileSync(new URL('../../app/api/cron/route.js', import.meta.url), 'utf8');
  assert.match(src, /import \{ chooseNote \} from '@\/lib\/content\/chooseNote'/);
  assert.match(src, /chooseNote\(previousNote, item\.note\)/);
  assert.doesNotMatch(src, /note:\s*item\.note/);
});
