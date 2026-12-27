import assert from 'node:assert/strict';
import { test } from 'node:test';

import { DOMParser } from '@xmldom/xmldom';

import { buildGpx, getGpxFilename, hasTimes, isOtherSport, parseGpx } from '../app/utils/gpx.ts';

// Only exists in the browsers
globalThis.DOMParser = DOMParser;

const gpx = (content) =>
  `<?xml version="1.0" encoding="UTF-8"?>
   <gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"
     xmlns:ns3="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">${content}</gpx>`;

test('reads the tracks and their segments, not the routes nor the waypoints', () => {
  const tracks = parseGpx(
    gpx(`<metadata><name>Fichier</name></metadata>
      <wpt lat="1" lon="1"/><rte><rtept lat="1" lon="1"/></rte>
      <trk>
        <name><![CDATA[Loire & Cher]]></name><type>cycling</type>
        <trkseg>
          <trkpt lat="47.5" lon="0.9">
            <extensions><ns3:time>2000-01-01T00:00:00Z</ns3:time></extensions>
            <ele>71.4</ele><time>2026-07-12T08:00:00.000Z</time>
          </trkpt>
          <trkpt lat="47.6" lon="-0.9"><time>2026-07-12T10:00:01+02:00</time></trkpt>
        </trkseg>
        <trkseg><trkpt lat="" lon="0.9"><time>hier</time></trkpt></trkseg>
      </trk>
      <trk><trkseg/></trk>`),
  );
  const start = Date.parse('2026-07-12T08:00:00Z');

  assert.deepEqual(tracks, [
    {
      title: 'Loire & Cher',
      sport: 'cycling',
      segments: [
        [
          [0.9, 47.5, 71.4, start],
          [-0.9, 47.6, null, start + 1000],
        ],
        [[0.9, null, null, null]],
      ],
    },
    { title: null, sport: null, segments: [[]] },
  ]);
});

test('a planned route has no time', () => {
  const [track] = parseGpx(gpx('<trk><trkseg><trkpt lat="47" lon="1"/></trkseg></trk>'));
  assert.equal(hasTimes(track), false);
});

test('only the clearly other sports are refused', () => {
  const isOther = (sport) => isOtherSport({ title: null, sport, segments: [] });

  for (const sport of [null, 'cycling', 'Ride', 'mountain_biking', 'gravel_cycling', '1', 'other'])
    assert.equal(isOther(sport), false, sport);
  for (const sport of ['running', 'trail_running', 'Walk', 'hiking', '9', 'VirtualRide'])
    assert.equal(isOther(sport), true, sport);
});

test('another XML file is not a GPX', () => {
  assert.equal(parseGpx('<kml><trk/></kml>'), null);
});

test('a built GPX is read back as it was, without the points that have no position', () => {
  const time = Date.parse('2026-07-12T08:00:00.500Z');
  const xml = buildGpx('Loire & <Cher>\u0001 ]]>', [
    [
      [0.9, 47.5, 71.4, time],
      [null, 47.5, 71.4, time],
      [-0.0000005, 47.6, null, null],
    ],
    [[1, 48, 0, time]],
  ]);

  assert.deepEqual(parseGpx(xml), [
    {
      title: 'Loire & <Cher> ]]>',
      sport: 'cycling',
      segments: [
        [
          [0.9, 47.5, 71.4, time],
          [-0.0000005, 47.6, null, null],
        ],
        [[1, 48, 0, time]],
      ],
    },
  ]);
  assert.doesNotMatch(xml, /e-7/);
  assert.equal(parseGpx(buildGpx(null, []))[0].title, null);
});

test('the file is named after the day and the title', () => {
  const start = '2026-05-14T12:00:00Z';

  assert.equal(getGpxFilename(' Été à/vélo : n°1 ! ', start), '2026-05-14-ete-a-velo-n-1.gpx');
  assert.equal(getGpxFilename(null, start), '2026-05-14-trace.gpx');
  assert.equal(getGpxFilename('🚲', null), 'trace.gpx');
  assert.ok(getGpxFilename('a'.repeat(255), start).length < 80);
});
