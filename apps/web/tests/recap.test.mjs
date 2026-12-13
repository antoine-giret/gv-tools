import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  getCo2Saved,
  getEquivalence,
  getProfile,
  getTops,
} from '../app/dashboard/stats/global-stats/recap.ts';

const year = { type: 'year', startDate: new Date(2026, 0, 1), endDate: new Date(2026, 11, 31) };

test('picks the longest cycling reference the distance reaches', () => {
  assert.equal(getEquivalence(100), null);
  assert.equal(getEquivalence(42_000), 'soit 168 tours de vélodrome');
  assert.equal(getEquivalence(540_000), 'soit 2,1 fois Paris-Roubaix');
  assert.equal(getEquivalence(756_000), 'soit 1,2 fois La Loire à Vélo');
  assert.equal(getEquivalence(3_412_000), 'soit 2,6 fois La Vélodyssée');
  assert.equal(getEquivalence(8_930_000), "soit 1,9 fois l'EuroVelo 6");
  assert.equal(getEquivalence(13_600_000), 'soit 34 % du tour de la Terre');
  assert.equal(getEquivalence(52_100_000), 'soit 1,3 fois le tour de la Terre');
});

test('converts the distance into CO₂ saved', () => {
  assert.equal(getCo2Saved(1_000), null);
  assert.equal(getCo2Saved(3_412_000), '744 kg');
  assert.equal(getCo2Saved(5_500_000), '1,2 t');
});

const values = (weekDays, streak = 3, activeDays = 10) => ({
  activeDays,
  maxActiveDaysInARow: streak,
  distancesByWeekDays: weekDays,
  distancesByMonth: [0, 0, 0, 0, 388, 412, 0, 0, 361, 10, 0, 0],
  distancesByDays: [],
  distancesByYears: {},
});

test('gives the cycling profile, the first matching rule wins', () => {
  assert.equal(getProfile(year, values({ 1: 10 }, 3, 2)), null);
  assert.deepEqual(getProfile(year, values({ 1: 10 }, 12)), {
    name: 'Machine à séries',
    detail: '12 jours de suite',
  });
  assert.equal(getProfile(year, values({ 1: 82, 6: 18 })).name, 'Vélotaffeur·se');
  assert.deepEqual(getProfile(year, values({ 1: 40, 0: 60 })), {
    name: 'Rouleur·se du week-end',
    detail: '60 % de mes km le week-end',
  });
  assert.equal(getProfile(year, values({ 1: 60, 0: 40 })).name, 'Touche-à-tout');
});

test('lists the best months and week days of a year', () => {
  const tops = getTops(year, values({ 0: 5, 2: 612, 4: 598, 1: 571 }));

  assert.deepEqual(
    tops.map(({ title, items }) => [title, items.map(({ label }) => label)]),
    [
      ['Mes meilleurs mois', ['Juin', 'Mai', 'Septembre']],
      ['Mes jours préférés', ['Mardi', 'Jeudi', 'Lundi']],
    ],
  );
});

test('lists only the best days of a week', () => {
  const week = { type: 'week', startDate: new Date(2026, 11, 7), endDate: new Date(2026, 11, 13) };
  const tops = getTops(week, {
    ...values({ 1: 10, 3: 20 }),
    distancesByDays: [10, 0, 20, 0, 0, 0, 0],
  });

  assert.deepEqual(tops, [
    {
      title: 'Mes meilleurs jours',
      items: [
        { label: 'Mercredi', distance: 20 },
        { label: 'Lundi', distance: 10 },
      ],
    },
  ]);
});
