import type {
  TCommuteToWork,
  TCommuteToWorkOccurence,
  TCommuteToWorkOccurencesMap,
  TPeriod,
} from '@repo/models';

export const fmdConfigTypes = ['fixed', 'perKm', 'perDay'] as const;

export type TFmdConfigType = (typeof fmdConfigTypes)[number];

// Dates are days formatted as YYYY-MM-DD, endDate included
export type TFmdConfigInput = {
  type: TFmdConfigType;
  amount: number;
  annualCap: number | null;
  startDate: string;
  endDate: string | null;
  weekdays: number[];
};

export type TFmdConfig = TFmdConfigInput & { id: number };

// Days used when no config applies, as before configs existed
export const defaultWeekdays = [1, 2, 3, 4, 5];

export const dayRegex = /^\d{4}-\d{2}-\d{2}$/;

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

export function parseFmdConfig(body: unknown): TFmdConfigInput | null {
  if (!body || typeof body !== 'object') return null;
  const { type, amount, annualCap, startDate, endDate, weekdays } = body as Record<string, unknown>;

  if (!fmdConfigTypes.includes(type as TFmdConfigType)) return null;
  if (!isAmount(amount)) return null;
  if (annualCap !== null && !isAmount(annualCap)) return null;
  if (typeof startDate !== 'string' || !dayRegex.test(startDate)) return null;
  if (endDate !== null && (typeof endDate !== 'string' || !dayRegex.test(endDate))) return null;
  if (endDate !== null && endDate < startDate) return null;
  if (
    !Array.isArray(weekdays) ||
    weekdays.length === 0 ||
    weekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)
  )
    return null;

  return {
    type: type as TFmdConfigType,
    amount,
    // The fixed amount is already yearly
    annualCap: type === 'fixed' ? null : annualCap,
    startDate,
    endDate,
    weekdays: [...new Set(weekdays as number[])].sort(),
  };
}

export const toDayKey = (date: Date) => date.toISOString().split('T')[0] as string;

// Noon avoids switching day with the time zone, as the calendar does
export const fromDayKey = (key: string) => new Date(`${key}T12:00:00`);

export const findConfig = (configs: TFmdConfig[] | undefined, key: string) =>
  configs?.find(({ startDate, endDate }) => startDate <= key && (!endDate || key <= endDate));

// Two of them never overlap, but one may follow another during the period
export const getPeriodConfigs = (configs: TFmdConfig[], start: string, end: string) =>
  configs.filter(({ startDate, endDate }) => startDate <= end && (!endDate || endDate >= start));

export const getWeekdays = (configs: TFmdConfig[] | undefined, key: string) =>
  findConfig(configs, key)?.weekdays ?? defaultWeekdays;

// At most one per day and direction: the first one, as several traces or commutes may match
export const getValidatedOccurrence = (occurrences: TCommuteToWorkOccurence[]) =>
  occurrences.find(({ status }) => status === 'validated');

export type TCommuteStatus = 'validated' | 'manual' | 'candidate' | 'refused' | 'missing';

// The occurrences that give a day and direction its status, and this status. A suggestion left
// to check comes before the refused ones
export function getCommuteStatus(occurrences: TCommuteToWorkOccurence[]): {
  occurrences: TCommuteToWorkOccurence[];
  status: TCommuteStatus;
} {
  for (const status of ['validated', 'potential', 'refused'] as const) {
    const matching = occurrences.filter((occurrence) => occurrence.status === status);
    if (matching.length === 0) continue;
    if (status === 'validated' && matching.every(({ userTraceId }) => !userTraceId))
      return { occurrences: matching, status: 'manual' };

    return { occurrences: matching, status: status === 'potential' ? 'candidate' : status };
  }

  return { occurrences: [], status: 'missing' };
}

// Same days and same status as the calendar: holidays are not taken out
export function getPeriodSummary(
  period: TPeriod,
  occurrencesMap: TCommuteToWorkOccurencesMap,
  configs: TFmdConfig[] | undefined,
) {
  let workingDays = 0;
  let validated = 0;
  const candidates: Array<{
    date: Date;
    direction: TCommuteToWorkOccurence['direction'];
    occurrences: TCommuteToWorkOccurence[];
  }> = [];
  const day = new Date(period.startDate);

  while (day.getTime() <= period.endDate.getTime()) {
    const key = toDayKey(day);
    if (getWeekdays(configs, key).includes(day.getDay())) {
      ++workingDays;
      for (const direction of ['homeToWork', 'workToHome'] as const) {
        const { occurrences, status } = getCommuteStatus(occurrencesMap[key]?.[direction] ?? []);
        if (status === 'validated') ++validated;
        if (status === 'candidate')
          candidates.push({ date: new Date(day), direction, occurrences });
      }
    }
    day.setDate(day.getDate() + 1);
  }

  return { workingDays, validated, candidates };
}

function addYears(key: string, years: number) {
  const date = fromDayKey(key);
  date.setFullYear(date.getFullYear() + years);

  return toDayKey(date);
}

function addDays(key: string, days: number) {
  const date = fromDayKey(key);
  date.setDate(date.getDate() + days);

  return toDayKey(date);
}

// The yearly cycle of the config that contains the day, cut at the config end
export function getCycle(config: TFmdConfig, key: string) {
  let start = config.startDate;
  while (addYears(start, 1) <= key) start = addYears(start, 1);
  const end = addDays(addYears(start, 1), -1);

  return { start, end: config.endDate && config.endDate < end ? config.endDate : end };
}

function getDayAmount(
  config: TFmdConfig,
  occurrences: TCommuteToWorkOccurencesMap[string] | undefined,
  commutesToWork: TCommuteToWork[],
) {
  if (!occurrences) return 0;

  const validated = (['homeToWork', 'workToHome'] as const).flatMap((direction) => {
    const occurrence = getValidatedOccurrence(occurrences[direction]);

    return occurrence ? [occurrence] : [];
  });

  if (config.type === 'perDay') return validated.length > 0 ? config.amount : 0;

  return validated.reduce((total, { commuteToWorkId, direction }) => {
    const commute = commutesToWork.find(({ id }) => id === commuteToWorkId);
    const distance = commute?.[`${direction}Distance`] ?? 0;

    return total + (distance / 1000) * config.amount;
  }, 0);
}

function sumDays(
  config: TFmdConfig,
  start: string,
  end: string,
  occurrencesMap: TCommuteToWorkOccurencesMap,
  commutesToWork: TCommuteToWork[],
) {
  let total = 0;

  for (let key = start; key <= end; key = addDays(key, 1)) {
    if (config.weekdays.includes(fromDayKey(key).getDay()))
      total += getDayAmount(config, occurrencesMap[key], commutesToWork);
  }

  return total;
}

// What a per km or per day config earns in [start, end], which must overlap the config,
// and in the yearly cycle that contains the end of that period
export function getCompensation(
  config: TFmdConfig,
  start: string,
  end: string,
  occurrencesMap: TCommuteToWorkOccurencesMap,
  commutesToWork: TCommuteToWork[],
) {
  const cap = config.annualCap ?? Infinity;
  const lastDay = config.endDate && config.endDate < end ? config.endDate : end;
  let from = start > config.startDate ? start : config.startDate;
  let period = 0;
  let year = 0;
  let cycle: ReturnType<typeof getCycle>;

  // A period may cross the start of a new cycle, where the cap starts over
  for (;;) {
    cycle = getCycle(config, from);
    const to = lastDay < cycle.end ? lastDay : cycle.end;
    const before = sumDays(config, cycle.start, addDays(from, -1), occurrencesMap, commutesToWork);
    const inPeriod = sumDays(config, from, to, occurrencesMap, commutesToWork);
    const after = sumDays(config, addDays(to, 1), cycle.end, occurrencesMap, commutesToWork);

    period += Math.min(before + inPeriod, cap) - Math.min(before, cap);
    year = Math.min(before + inPeriod + after, cap);
    if (to >= lastDay) break;
    from = addDays(to, 1);
  }

  return { cycle, period, year };
}

// What the configs of the period earn together. Null while the occurrences load
export function getPeriodAmount(
  configs: TFmdConfig[],
  start: string,
  end: string,
  occurrencesMap: TCommuteToWorkOccurencesMap | undefined,
  commutesToWork: TCommuteToWork[] | undefined,
) {
  const periodConfigs = getPeriodConfigs(configs, start, end);
  const [first] = periodConfigs;
  if (!first) return { type: 'none' as const };

  const variable = periodConfigs.filter(({ type }) => type !== 'fixed');
  // A yearly amount is not split by month
  if (variable.length === 0)
    return { type: 'fixed' as const, amount: (periodConfigs.at(-1) ?? first).amount };
  if (!occurrencesMap || !commutesToWork) return null;

  const compensations = variable.map((config) =>
    getCompensation(config, start, end, occurrencesMap, commutesToWork),
  );
  const [compensation] = compensations;

  return {
    type: 'variable' as const,
    amount: compensations.reduce((total, { period }) => total + period, 0),
    // The configs each have their own yearly cycle
    cycle:
      periodConfigs.length === 1 && compensation
        ? { ...compensation.cycle, amount: compensation.year, cap: first.annualCap }
        : null,
    withFixed: variable.length < periodConfigs.length,
  };
}
