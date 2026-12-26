import { TPeriod, TPeriodType } from '@repo/models';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useContext, useEffect, useMemo, useSyncExternalStore } from 'react';

import { UserContext } from '../context';
import { getPeriodQuery, periodFromSearchParams, periodToSearchParams } from '../utils/period';

const STORAGE_KEY = 'period';

// The period of the page, kept in its URL: the current month without any
export function usePeriod(periodTypes?: TPeriodType[]) {
  const { signedInUser } = useContext(UserContext);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const type = searchParams.get('period');
  const start = searchParams.get('start');
  const firstDate = signedInUser?.firstDate;
  const period = useMemo(
    () =>
      periodFromSearchParams(
        periodTypes && !periodTypes.some((value) => value === type) ? null : type,
        start,
        firstDate ?? new Date(),
      ),
    [periodTypes, type, start, firstDate],
  );

  // Replaced, not pushed: the back button leaves the page instead of undoing a period
  function setPeriod(value: TPeriod) {
    router.replace(`${pathname}?${new URLSearchParams(periodToSearchParams(value))}`, {
      scroll: false,
    });
  }

  return [period, setPeriod] as const;
}

const subscribe = () => () => {};

// Read when it is needed, on another page than the ones sharing it
export const getKeptPeriodQuery = () => sessionStorage.getItem(STORAGE_KEY) ?? '';

// The period to open the pages sharing it with, as long as the tab is open
export function useSharedPeriodQuery(isSharing: boolean) {
  const query = getPeriodQuery(useSearchParams());
  const keptQuery = useSyncExternalStore(subscribe, getKeptPeriodQuery, () => '');

  useEffect(() => {
    if (isSharing) sessionStorage.setItem(STORAGE_KEY, query);
  }, [isSharing, query]);

  return isSharing ? query : keptQuery;
}
