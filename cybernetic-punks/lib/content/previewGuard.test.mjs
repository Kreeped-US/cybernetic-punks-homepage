// lib/content/previewGuard.test.mjs
// Brief 517: which official posts count as previews. The cron behaviour is tested end to end in
// app/api/cron/previewRegrade.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPreviewPost, splitPreviews, withoutPreviewText } from './previewGuard.js';
import { marathon } from '../games/marathon.js';

const NOW = Date.parse('2026-12-03T19:00:00Z');
const item = (title, contents, at) => ({ title, contents: contents || '', publishedAt: at || '2026-12-03T16:00:00Z' });

test('previews: marked in the title, or in the opening when the title says nothing clear', () => {
  for (const p of [
    item('Marathon Symbiosis Update Preview'), item('Season 4 Sneak Peek'), item('Symbiosis Patch Notes Preview'),
    item('Big changes coming in Symbiosis'), item('Symbiosis arrives on December 8'),
    item('Combat Tuning', 'A preview of what we are changing.'), item('Combat Tuning', 'These changes are coming in the next update.'),
    item('Combat Tuning', 'The update launches for everyone on December 8 at 10AM PT.'),
  ]) assert.equal(isPreviewPost(p, NOW), true, p.title + ' | ' + p.contents);
});

test('real patches are never blocked by future dates or plans in their body', () => {
  const body = 'A new event arrives on December 15. More changes are coming in a later patch. See the preview from last week.';
  for (const p of [
    item('Marathon Update 1.2.0', body), item('Marathon Symbiosis Patch Notes', body), item('Hotfix 1.1.9.8', body),
    item('WARDOGS | Season 03 Patch Notes', body), item('Bodycam PATCH NOTES V0.9.2', body), item('Symbiosis is live now', body),
    item('Combat Tuning', 'Now live: SMG changes. ' + body), item('Combat Tuning', 'We changed SMG damage.'),
  ]) assert.equal(isPreviewPost(p, NOW), false, p.title);
});

test('an announced date stops being a preview once it has passed, across a new year too', () => {
  const p = item('Combat Tuning', 'The update launches for everyone on December 8.');
  assert.equal(isPreviewPost(p, NOW), true);
  assert.equal(isPreviewPost(p, Date.parse('2026-12-09T19:00:00Z')), false);
  const january = item('Combat Tuning', 'The season launches worldwide on January 12.', '2026-12-28T16:00:00Z');
  assert.equal(isPreviewPost(january, Date.parse('2026-12-28T19:00:00Z')), true);
});

test('splitPreviews: newest post decides; press and unrelated posts are ignored; non-preview runs keep every item', () => {
  const rules = marathon.sources.patchNotes.detection;
  const preview = { ...item('Marathon Symbiosis Update Preview'), is_official: true, is_patch_note: true };
  const real = { ...item('Marathon Update 1.2.0', '', '2026-12-08T18:00:00Z'), is_official: true, is_patch_note: true };
  const press = { ...item('Update preview: our thoughts', '', '2026-12-09T18:00:00Z'), is_official: false, is_patch_note: false };
  const blog = { ...item('Community spotlight preview', '', '2026-12-09T18:00:00Z'), is_official: true, is_patch_note: false };
  const old = { ...preview, is_patch_note: false };
  assert.deepEqual(splitPreviews([preview], [preview], rules, NOW), { released: [], previews: [preview], newestIsPreview: true });
  assert.deepEqual(splitPreviews([press, blog, real, old], [real], rules, NOW), { released: [real], previews: [old], newestIsPreview: false });
  assert.deepEqual(splitPreviews([real], [real], rules, NOW), { released: [real], previews: [], newestIsPreview: false });
  assert.deepEqual(splitPreviews(undefined, [], undefined, NOW), { released: [], previews: [], newestIsPreview: false });
});

test('withoutPreviewText removes only the preview text', () => {
  const out = withoutPreviewText('A REAL b PREVIEW c', [{ contents: 'PREVIEW' }, { contents: '' }]);
  assert.ok(out.startsWith('A REAL b (Text removed') && out.endsWith(' c') && !out.includes('PREVIEW'));
  assert.equal(withoutPreviewText('same', []), 'same');
});
