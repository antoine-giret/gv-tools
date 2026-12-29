import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getTakenAt } from '../app/utils/trace-photos.ts';

const lastModified = Date.parse('2026-12-28T12:00:00Z');
const takenAt = (...parts) => getTakenAt(new File(parts, 'photo.jpg', { lastModified }));

test('reads when a photo was taken, not when it was edited nor picked', async () => {
  const date = await takenAt(
    new Uint8Array([0xff, 0xd8, 0xff, 0xe1]),
    'Exif\0\x002026:08:01 09:00:00\x002026:07:12 10:30:05\0',
  );
  assert.deepEqual(date, new Date('2026-07-12T10:30:05'));
});

test('uses the date of the file without a valid EXIF date', async () => {
  assert.deepEqual(await takenAt('no date'), new Date(lastModified));
  assert.deepEqual(await takenAt('0000:00:00 00:00:00\0'), new Date(lastModified));
});
