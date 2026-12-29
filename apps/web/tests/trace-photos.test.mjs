import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readExif, sortPhotos } from '../app/utils/trace-photos.ts';

const ascii = (tag, value) => ({ tag, type: 2, count: value.length + 1, data: `${value}\0` });
const angle = (tag, ...values) => {
  const data = Buffer.alloc(24);
  values.forEach((value, i) => {
    data.writeUInt32LE(value * 100, i * 8);
    data.writeUInt32LE(100, i * 8 + 4);
  });

  return { tag, type: 5, count: 3, data };
};

// Little-endian TIFF: the main directory, then the EXIF and GPS ones
function exif({ main = [], taken = [], gps = [] }) {
  const size = (entries) => 6 + entries.length * 12;
  const pointers = [0x8769, 0x8825].map((tag) => ({
    tag,
    type: 4,
    count: 1,
    data: Buffer.alloc(4),
  }));
  const directories = [[...main, ...pointers], taken, gps];
  const starts = [8, 8 + size(directories[0]), 8 + size(directories[0]) + size(taken)];
  pointers.forEach(({ data }, i) => data.writeUInt32LE(starts[i + 1]));

  const file = Buffer.alloc(1000);
  file.write('II*\0', 'latin1');
  file.writeUInt32LE(8, 4);
  let free = starts[2] + size(gps);
  directories.forEach((entries, d) => {
    file.writeUInt16LE(entries.length, starts[d]);
    entries.forEach(({ tag, type, count, data }, i) => {
      const entry = starts[d] + 2 + i * 12;
      file.writeUInt16LE(tag, entry);
      file.writeUInt16LE(type, entry + 2);
      file.writeUInt32LE(count, entry + 4);
      const bytes = Buffer.from(data);
      if (bytes.length > 4) file.writeUInt32LE(free, entry + 8);
      bytes.copy(file, bytes.length > 4 ? free : entry + 8);
      if (bytes.length > 4) free += bytes.length;
    });
  });

  return file;
}
const read = (...parts) => readExif(new Blob(parts));

test('reads when and where a photo was taken, not when it was edited', async () => {
  const data = exif({
    main: [ascii(0x0132, '2026:07:01 09:00:00')],
    taken: [ascii(0x9003, '2026:07:12 10:30:05'), ascii(0x9011, '+02:00')],
    gps: [ascii(1, 'S'), angle(2, 45, 30, 36), ascii(3, 'W'), angle(4, 6, 15, 0)],
  });
  const expected = { takenAt: '2026-07-12T08:30:05.000Z', position: [-6.25, -45.51] };

  assert.deepEqual(await read('\xff\xd8\xff\xe1', 'Exif\0\0', data), expected);
  // A HEIC file names the block first, and may have it after the image
  assert.deepEqual(await read('Exif\0\0', Buffer.alloc(300_000), 'Exif\0\0', data), expected);
});

test('uses the time zone of the browser without another one', async () => {
  const { takenAt, position } = await read(
    'Exif\0\0',
    exif({ taken: [ascii(0x9003, '2026:07:12 10:30:05')] }),
  );
  assert.equal(takenAt, new Date('2026-07-12T10:30:05').toISOString());
  assert.equal(position, null);
});

test('tells nothing without valid EXIF data', async () => {
  const unknown = { takenAt: null, position: null };
  assert.deepEqual(await read('no date'), unknown);
  assert.deepEqual(await read('Exif\0\0II*\0'), unknown);
  assert.deepEqual(
    await read('Exif\0\0', exif({ taken: [ascii(0x9003, '0000:00:00 00:00:00')] })),
    unknown,
  );
});

test('sorts the photos of several traces, those without a date first', () => {
  const photos = [
    { id: 1, takenAt: '2026-07-12T10:00:00+00:00' },
    { id: 2, takenAt: null },
    { id: 3, takenAt: '2026-07-12T08:00:00+00:00' },
    { id: 4, takenAt: null },
  ];
  assert.deepEqual(
    sortPhotos(photos).map(({ id }) => id),
    [2, 4, 3, 1],
  );
});
