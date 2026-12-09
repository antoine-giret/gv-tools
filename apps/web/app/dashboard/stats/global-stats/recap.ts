import type { TPeriod } from '@repo/models';
import { match } from 'ts-pattern';

import type { TValues } from '../types';

// Same output as utils/stats formatNumber, without its import so node --test can load this file.
const formatNumber = (value: number) => value.toLocaleString('fr').replace(/\s/g, '\u00A0');

// Distances in meters, from the longest; the Earth is handled apart as it shows as a percentage under one lap.
const earthLap = 40_075_000;
const references = [
  { distance: 4_700_000, label: "l'EuroVelo 6" },
  { distance: 1_300_000, label: 'La Vélodyssée' },
  { distance: 630_000, label: 'La Loire à Vélo' },
  { distance: 258_000, label: 'Paris-Roubaix' },
];
const velodromeLap = 250;

const formatRatio = (ratio: number) => formatNumber(Math.round(ratio * 10) / 10);

export function getEquivalence(distance: number): string | null {
  if (distance >= earthLap)
    return `soit ${formatRatio(distance / earthLap)} fois le tour de la Terre`;
  if (distance >= 10_000_000)
    return `soit ${Math.round((distance / earthLap) * 100)} % du tour de la Terre`;

  const reference = references.find((ref) => distance >= ref.distance);
  if (reference)
    return `soit ${formatRatio(distance / reference.distance)} fois ${reference.label}`;

  const laps = Math.floor(distance / velodromeLap);
  if (laps === 0) return null;

  return `soit ${formatNumber(laps)} ${laps === 1 ? 'tour' : 'tours'} de vélodrome`;
}

// Average petrol car, ADEME (impactco2.fr): 0.218 kgCO2e per km.
const co2KgPerKm = 0.218;

export function getCo2Saved(distance: number): string | null {
  const kg = Math.round((distance / 1000) * co2KgPerKm);
  if (kg === 0) return null;
  if (kg < 1000) return `${formatNumber(kg)} kg`;

  return `${formatNumber(Math.round(kg / 100) / 10)} t`;
}

export function getProfile(
  period: TPeriod,
  values: TValues,
): { detail: string; name: string } | null {
  if (values.activeDays < 3) return null;

  const streak = values.maxActiveDaysInARow;
  if (streak >= (period.type === 'week' ? 7 : 10))
    return { name: 'Machine à séries', detail: `${streak} jours de suite` };

  const byDay = values.distancesByWeekDays;
  const total = Object.values(byDay).reduce((sum, distance) => sum + distance, 0);
  if (total === 0) return null;

  const weekPercent = Math.round(
    ([1, 2, 3, 4, 5].reduce((sum, day) => sum + (byDay[day] || 0), 0) / total) * 100,
  );

  if (weekPercent >= 70)
    return { name: 'Vélotaffeur·se', detail: `${weekPercent} % de mes km en semaine` };
  if (weekPercent <= 50)
    return {
      name: 'Rouleur·se du week-end',
      detail: `${100 - weekPercent} % de mes km le week-end`,
    };

  return {
    name: 'Touche-à-tout',
    detail: `${weekPercent} % en semaine, ${100 - weekPercent} % le week-end`,
  };
}

export type TTop = { items: Array<{ distance: number; label: string }>; title: string };

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function getTop(title: string, entries: Array<{ distance: number; label: string }>): TTop {
  return {
    title,
    items: entries
      .filter(({ distance }) => distance > 0)
      .sort((a, b) => b.distance - a.distance)
      .slice(0, 3),
  };
}

export function getTops(period: TPeriod, values: TValues): TTop[] {
  const day = (index: number) => {
    const date = new Date(period.startDate);
    date.setDate(date.getDate() + index);

    return date;
  };
  const weekDays = getTop(
    'Mes jours préférés',
    Object.entries(values.distancesByWeekDays).map(([key, distance]) => ({
      // 2023-01-01 was a Sunday, the key 0
      label: capitalize(
        new Intl.DateTimeFormat('fr', { weekday: 'long' }).format(
          new Date(2023, 0, 1 + Number(key)),
        ),
      ),
      distance,
    })),
  );

  const tops = match(period.type)
    .with('week', () => [
      getTop(
        'Mes meilleurs jours',
        values.distancesByDays.map((distance, index) => ({
          label: capitalize(new Intl.DateTimeFormat('fr', { weekday: 'long' }).format(day(index))),
          distance,
        })),
      ),
    ])
    .with('month', () => [
      getTop(
        'Mes meilleurs jours',
        values.distancesByDays.map((distance, index) => ({
          label: capitalize(
            new Intl.DateTimeFormat('fr', { weekday: 'short', day: 'numeric' }).format(day(index)),
          ),
          distance,
        })),
      ),
      weekDays,
    ])
    .with('year', () => [
      getTop(
        'Mes meilleurs mois',
        values.distancesByMonth.map((distance, month) => ({
          label: capitalize(
            new Intl.DateTimeFormat('fr', { month: 'long' }).format(new Date(2000, month, 1)),
          ),
          distance,
        })),
      ),
      weekDays,
    ])
    .with('allTime', () => [
      getTop(
        'Mes meilleures années',
        Object.entries(values.distancesByYears).map(([year, distance]) => ({
          label: year,
          distance,
        })),
      ),
      weekDays,
    ])
    .exhaustive();

  return tops.filter(({ items }) => items.length > 0);
}
