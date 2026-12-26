import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getBikeLabel, parseBike } from '../app/utils/bikes.ts';

const bike = { name: '', brand: '', model: '', isDefault: false };

test('the name is only optional with both a brand and a model', () => {
  assert.equal(parseBike(bike), null);
  assert.equal(parseBike({ ...bike, name: ' ', brand: 'Peugeot' }), null);
  assert.equal(parseBike({ ...bike, model: 'LC01' }), null);
  assert.equal(parseBike({ ...bike, name: 'Ville' }).name, 'Ville');

  const unnamed = parseBike({ ...bike, brand: ' Peugeot ', model: 'LC01' });
  assert.deepEqual(unnamed, {
    name: null,
    brand: 'Peugeot',
    model: 'LC01',
    isDefault: false,
    distance: undefined,
  });
  assert.equal(getBikeLabel(unnamed), 'Peugeot LC01');
});

test('an invalid bike is refused', () => {
  assert.equal(parseBike(null), null);
  assert.equal(parseBike({ ...bike, name: 'a'.repeat(51) }), null);
  assert.equal(parseBike({ ...bike, name: 'Ville', isDefault: 'yes' }), null);
  for (const distance of ['12', -1, 1e12])
    assert.equal(parseBike({ ...bike, name: 'Ville', distance }), null);
});

test('no distance is not the same as an unchanged one', () => {
  assert.equal(parseBike({ ...bike, name: 'Ville', distance: null }).distance, null);
  assert.equal(parseBike({ ...bike, name: 'Ville', distance: 0 }).distance, 0);
  assert.equal(parseBike({ ...bike, name: 'Ville' }).distance, undefined);
});
