import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// The app imports its files without their extension
registerHooks({
  resolve: (specifier, context, next) =>
    next(/^\.\/[^.]+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const { parseMaintenance } = await import('../app/utils/maintenances.ts');

const maintenance = { type: 'chain', date: '2026-07-13', distance: 3_000_000, note: ' KMC ' };

test('a maintenance is parsed, with or without a distance', () => {
  assert.deepEqual(parseMaintenance(maintenance), { ...maintenance, note: 'KMC' });
  assert.equal(parseMaintenance({ ...maintenance, distance: null }).distance, null);
  assert.equal(parseMaintenance({ ...maintenance, distance: 0 }).distance, 0);
});

test('an invalid maintenance is refused', () => {
  assert.equal(parseMaintenance(null), null);
  for (const values of [
    { type: 'saddle' },
    { date: '2026-02-30' },
    { date: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10) },
    { distance: undefined },
    { distance: -1 },
    { distance: 1e12 },
    { note: 'a'.repeat(501) },
    { note: null },
  ])
    assert.equal(parseMaintenance({ ...maintenance, ...values }), null, JSON.stringify(values));
});
