import { TPeriod } from '@repo/models';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { useTheme } from 'next-themes';
import { useEffect, useMemo, useRef } from 'react';

import { Selection, useSelection } from '../selection';
import { statsMap, TValues } from '../types';

Chart.register(
  LinearScale,
  CategoryScale,
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
);

const { format: formatDistance } = statsMap.distance;

const formatters = {
  weekDay: new Intl.DateTimeFormat('fr', { weekday: 'long' }),
  shortDay: new Intl.DateTimeFormat('fr', { weekday: 'short', day: 'numeric' }),
  fullDay: new Intl.DateTimeFormat('fr', { weekday: 'long', day: 'numeric', month: 'long' }),
  shortMonth: new Intl.DateTimeFormat('fr', { month: 'short' }),
  fullMonth: new Intl.DateTimeFormat('fr', { month: 'long', year: 'numeric' }),
};

// Daily points for week and month, the 12 months for year, months or years since the first one for allTime.
function getSeries({ type, startDate, endDate }: TPeriod, values: TValues | undefined) {
  const labels: string[] = [];
  const tooltipLabels: string[] = [];
  const data: Array<number | null> = [];
  const dates: Date[] = [];
  const now = Date.now();

  if (type === 'year') {
    for (let index = 0; index < 12; ++index) {
      const month = new Date(startDate.getFullYear(), index, 1);
      dates.push(month);
      labels.push(formatters.shortMonth.format(month));
      tooltipLabels.push(formatters.fullMonth.format(month));
      // Months still to come stay empty.
      data.push(values && month.getTime() <= now ? (values.distancesByMonth[index] ?? 0) : null);
    }

    return { labels, tooltipLabels, data, dates, unit: 'month' as const };
  }

  if (type === 'allTime') {
    // One bar per calendar year from 5 years of history, one per month below.
    const firstYear = startDate.getFullYear();
    if (endDate.getFullYear() - firstYear + 1 >= 5) {
      for (let year = firstYear; year <= endDate.getFullYear(); ++year) {
        dates.push(new Date(year, 0, 1));
        labels.push(`${year}`);
        tooltipLabels.push(`${year}`);
        data.push(values ? 0 : null);
      }
      values?.distancesByMonthsSinceStart.forEach((distance, index) => {
        const yearIndex = Math.floor((startDate.getMonth() + index) / 12);
        if (yearIndex < data.length) data[yearIndex] = (data[yearIndex] ?? 0) + distance;
      });

      return { labels, tooltipLabels, data, dates, unit: 'year' as const };
    }

    const month = new Date(firstYear, startDate.getMonth(), 1);
    for (let index = 0; month.getTime() <= endDate.getTime(); ++index) {
      dates.push(new Date(month));
      labels.push(month.getMonth() === 0 ? `${month.getFullYear()}` : '');
      tooltipLabels.push(formatters.fullMonth.format(month));
      data.push(values?.distancesByMonthsSinceStart[index] ?? null);
      month.setMonth(month.getMonth() + 1);
    }

    return { labels, tooltipLabels, data, dates, unit: 'month' as const };
  }

  const day = new Date(startDate);
  for (let index = 0; day.getTime() <= endDate.getTime(); ++index) {
    dates.push(new Date(day));
    labels.push(
      type === 'week'
        ? formatters.weekDay.format(day)
        : type === 'month'
          ? formatters.shortDay.format(day)
          : day.getDate() === 1
            ? formatters.shortMonth.format(day)
            : '',
    );
    tooltipLabels.push(formatters.fullDay.format(day));
    // Days still to come stay empty so the profile stops at today.
    data.push(values && day.getTime() <= now ? (values.distancesByDays[index] ?? 0) : null);
    day.setDate(day.getDate() + 1);
  }

  return { labels, tooltipLabels, data, dates, unit: 'day' as const };
}

export function DistanceChart({
  exported,
  period,
  values,
  setReady,
}: {
  exported?: boolean;
  period: TPeriod;
  setReady?: (ready: boolean) => void;
  values: TValues | undefined;
}) {
  // A ref, not an id: the export preview and the captured export draw this chart at the same time
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart>(null);
  const { resolvedTheme: theme } = useTheme();
  const series = useMemo(() => getSeries(period, values), [period, values]);
  const [selectedIndex, select] = useSelection(period);

  useEffect(() => {
    let timeout: NodeJS.Timeout;

    const ctx = canvasRef.current;
    if (ctx) {
      // Read the palette from the canvas so exports, rendered inside a `.brand` box, get its colors.
      const styles = getComputedStyle(ctx);
      const color = (name: string) => styles.getPropertyValue(name).trim();
      const { labels, tooltipLabels, data } = series;
      const recordIndex = data.reduce<number>(
        (best, value, index) => ((value ?? 0) > (data[best] ?? 0) ? index : best),
        0,
      );
      const isRecord = (index: number) => !!data[recordIndex] && index === recordIndex;
      const bars = period.type === 'year' || period.type === 'allTime';
      // Monthly allTime bars only label January
      const sparseLabels = period.type === 'allTime' && labels.some((label) => !label);
      // Exports are 1080px wide images seen on a phone: everything is drawn bigger.
      const scale = exported ? 2.5 : 1;
      const font = { family: styles.fontFamily, size: exported ? 26 : 12 };

      // On the exported green the accent is the record yellow: plain bars use the fill (white)
      const barColor = color(exported ? '--accent-fill' : '--accent');
      const recordColors = data.map((_, index) => (isRecord(index) ? color('--record') : barColor));

      chartRef.current = new Chart(ctx, {
        type: 'line',
        data: {
          labels,
          datasets: [
            bars
              ? {
                  type: 'bar' as const,
                  data,
                  label: 'Distance roulée',
                  backgroundColor: recordColors,
                  borderColor: color('--foreground'),
                  borderWidth: data.map((_, index) => (isRecord(index) ? 2 * scale : 0)),
                  borderRadius: 2 * scale,
                  borderSkipped: 'bottom',
                }
              : {
                  data,
                  label: 'Distance roulée',
                  fill: false,
                  borderColor: barColor,
                  borderWidth: 2 * scale,
                  borderJoinStyle: 'round',
                  tension: 0,
                  pointRadius: data.map((_, index) => (isRecord(index) ? 6 * scale : 0)),
                  pointHoverRadius: data.map((_, index) => (isRecord(index) ? 7 : 4)),
                  pointBackgroundColor: recordColors,
                  pointBorderColor: color('--foreground'),
                  pointBorderWidth: data.map((_, index) => (isRecord(index) ? 2 * scale : 0)),
                },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: exported ? false : undefined,
          interaction: { mode: 'index', intersect: false },
          // Not the days or months still to come
          onClick: (_, [element]) => {
            if (!exported && element && data[element.index] !== null) select(element.index);
          },
          scales: {
            x: {
              offset: bars,
              grid: { display: false },
              // a softer baseline on the image, where it would draw the eye away from the line
              border: { color: color(exported ? '--line' : '--foreground'), width: 2 * scale },
              ticks: {
                color: color('--muted'),
                font,
                maxRotation: 0,
                autoSkip: !sparseLabels,
              },
            },
            y: {
              beginAtZero: true,
              border: { display: false },
              grid: { color: color('--line') },
              ticks: {
                color: color('--muted'),
                font,
                maxTicksLimit: 4,
                callback: (value) =>
                  typeof value === 'number' ? `${formatDistance(value)} km` : '',
              },
            },
          },
          plugins: {
            tooltip: {
              enabled: !exported,
              callbacks: {
                title: ([{ dataIndex }]) => tooltipLabels[dataIndex],
                label: ({ parsed: { y } }) => ` ${y ? formatDistance(y) : 0} km`,
              },
            },
          },
        },
      });

      timeout = setTimeout(() => setReady?.(true), 500);
    }

    return () => {
      if (timeout) clearTimeout(timeout);
      setReady?.(false);
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [period, theme, series]);

  const chart = (
    <div className={exported ? 'relative min-h-0 grow' : 'h-56 @2xl:h-72'}>
      <canvas
        aria-label={
          period.type === 'year'
            ? 'Distance parcourue par mois sur l’année'
            : period.type === 'allTime'
              ? 'Distance parcourue depuis le début'
              : 'Profil de la distance parcourue sur la période'
        }
        className={`w-full h-full ${exported ? '' : 'cursor-pointer'}`}
        ref={canvasRef}
        role="img"
      />
    </div>
  );
  if (exported) return chart;

  return (
    <div className="flex flex-col gap-3">
      {chart}
      <Selection
        period={period}
        selected={
          selectedIndex === null
            ? null
            : {
                date: series.dates[selectedIndex],
                distance: series.data[selectedIndex] ?? 0,
                label: series.tooltipLabels[selectedIndex],
              }
        }
        unit={series.unit}
      />
    </div>
  );
}
