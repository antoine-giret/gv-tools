import { GearSixIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react/ssr';
import { TCommuteToWork, TCommuteToWorkOccurencesMap, TPeriod } from '@repo/models';
import { useContext, useMemo, useState } from 'react';

import { Button, Card, Menu, Skeleton } from '../../../components';
import { UserContext } from '../../../context';
import {
  toOccurrencesMap,
  useCommutesToWorkOccurrences,
} from '../../../hooks/queries/use-commutes-to-work';
import { useDeleteFmdConfig } from '../../../hooks/queries/use-fmd-configs';
import { fromDayKey, getCompensation, getCycle, TFmdConfig, toDayKey } from '../../../utils/fmd';
import { weekDays, weekDaysMap } from '../../stats/types';

import { ConfigDialog } from './config-dialog';

const euros = new Intl.NumberFormat('fr', { style: 'currency', currency: 'EUR' });
const rate = new Intl.NumberFormat('fr', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 3,
});
const longDate = new Intl.DateTimeFormat('fr', { dateStyle: 'long' });
const monthFormat = new Intl.DateTimeFormat('fr', { month: 'long', year: 'numeric' });

const formatDay = (key: string) => longDate.format(fromDayKey(key));

const units = { fixed: 'an', perKm: 'km', perDay: 'jour' } as const;

export function CompensationCard({
  configs,
  period,
  commutesToWork,
  commuteToWorkIds,
}: {
  commutesToWork: TCommuteToWork[] | undefined;
  commuteToWorkIds: number[] | undefined;
  configs: TFmdConfig[] | undefined;
  period: TPeriod;
}) {
  const { signedInUser } = useContext(UserContext);
  const [editing, setEditing] = useState<TFmdConfig | 'new' | null>(null);
  const [showPast, setShowPast] = useState(false);
  const { mutate: deleteConfig } = useDeleteFmdConfig(signedInUser);

  const monthStart = toDayKey(period.startDate);
  const monthEnd = toDayKey(period.endDate);
  const today = toDayKey(new Date());
  const inMonth = (config: TFmdConfig) =>
    config.startDate <= monthEnd && (!config.endDate || config.endDate >= monthStart);

  // The yearly cycles of the month's configs, whose caps need every day of the cycle
  const cyclesPeriod = useMemo<TPeriod | undefined>(() => {
    const bounds = (configs ?? [])
      .filter(({ type, startDate, endDate }) => {
        return type !== 'fixed' && startDate <= monthEnd && (!endDate || endDate >= monthStart);
      })
      // A month may cross the start of a new cycle: from the first cycle to the last one
      .flatMap((config) => {
        const { startDate, endDate } = config;

        return [
          getCycle(config, startDate > monthStart ? startDate : monthStart).start,
          getCycle(config, endDate && endDate < monthEnd ? endDate : monthEnd).end,
        ];
      })
      .sort();
    if (bounds.length === 0) return undefined;

    return {
      type: 'year',
      startDate: fromDayKey(bounds[0] as string),
      endDate: fromDayKey(bounds.at(-1) as string),
    };
  }, [configs, monthStart, monthEnd]);

  const { data: cyclesOccurrences } = useCommutesToWorkOccurrences({
    user: signedInUser,
    period: cyclesPeriod ?? period,
    commuteToWorkIds: cyclesPeriod ? commuteToWorkIds : undefined,
  });
  const cyclesMap = useMemo(() => toOccurrencesMap(cyclesOccurrences), [cyclesOccurrences]);

  const visible = configs?.filter(
    (config) => !config.endDate || config.endDate >= today || inMonth(config),
  );
  const past = configs?.filter((config) => !visible?.includes(config)) ?? [];

  const renderConfig = (config: TFmdConfig) => (
    <ConfigItem
      commutesToWork={commutesToWork}
      config={config}
      key={config.id}
      month={inMonth(config) ? { start: monthStart, end: monthEnd } : undefined}
      monthLabel={monthFormat.format(period.startDate)}
      occurrencesMap={cyclesMap}
      onDelete={() => {
        if (confirm('Supprimer cette config ?')) deleteConfig(config.id);
      }}
      onEdit={() => setEditing(config)}
    />
  );

  return (
    <section aria-labelledby="compensation-title" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold" id="compensation-title">
          Indemnité
        </h2>
        <Button
          aria-label="Ajouter une config FMD"
          Icon={PlusIcon}
          label="Ajouter"
          onClick={() => setEditing('new')}
          variant="outlined"
        />
      </div>
      {!configs ? (
        <Skeleton size="xl" variant="text" width="w-[80%]" />
      ) : (
        <div className="flex flex-col gap-3">
          {configs.length === 0 && (
            <p className="text-muted">
              Ajoutez la config FMD de votre employeur pour calculer votre indemnité.
            </p>
          )}
          {visible?.map(renderConfig)}
          {past.length > 0 && (
            <button
              aria-expanded={showPast}
              className="cursor-pointer self-start text-sm font-semibold text-accent hover:underline"
              onClick={() => setShowPast((value) => !value)}
              type="button"
            >
              {showPast
                ? 'Masquer les anciennes configs'
                : `Voir les anciennes configs (${past.length})`}
            </button>
          )}
          {showPast && past.map(renderConfig)}
        </div>
      )}
      {editing && (
        <ConfigDialog
          config={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          user={signedInUser}
        />
      )}
    </section>
  );
}

function ConfigItem({
  config,
  month,
  monthLabel,
  occurrencesMap,
  commutesToWork,
  onEdit,
  onDelete,
}: {
  commutesToWork: TCommuteToWork[] | undefined;
  config: TFmdConfig;
  month: { end: string; start: string } | undefined;
  monthLabel: string;
  occurrencesMap: TCommuteToWorkOccurencesMap | undefined;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const { type, amount, annualCap, startDate, endDate, weekdays } = config;
  const compensation =
    month && type !== 'fixed' && occurrencesMap && commutesToWork
      ? getCompensation(config, month.start, month.end, occurrencesMap, commutesToWork)
      : undefined;

  return (
    <Card>
      <div
        className={`flex flex-col gap-2 rounded-md p-4 ${month ? 'border-l-2 border-l-accent' : ''}`}
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-2xl font-semibold leading-none">
            {(type === 'fixed' ? euros : rate).format(amount)}&nbsp;/&nbsp;{units[type]}
          </h3>
          <Menu
            Icon={GearSixIcon}
            items={[
              { Icon: PencilSimpleIcon, label: 'Modifier', onClick: onEdit },
              { danger: true, Icon: TrashIcon, label: 'Supprimer', onClick: onDelete },
            ]}
            label="Actions de la config"
          />
        </div>
        <ul className="flex flex-col gap-0.5 text-sm text-muted">
          {type !== 'fixed' && (
            <li>
              {annualCap === null ? 'Sans plafond' : `Plafond ${euros.format(annualCap)} / an`}
            </li>
          )}
          <li>
            {endDate
              ? `Du ${formatDay(startDate)} au ${formatDay(endDate)}`
              : `Depuis le ${formatDay(startDate)}`}
          </li>
          <li>
            {weekDays
              .filter((day) => weekdays.includes(day))
              .map((day) => weekDaysMap[day].shortLabel)
              .join(', ')}
          </li>
        </ul>
        {month && type !== 'fixed' && (
          <div className="flex flex-col gap-0.5">
            {compensation ? (
              <>
                <span className="font-semibold">
                  {euros.format(compensation.period)} en {monthLabel}
                </span>
                <span className="text-sm text-muted">
                  {euros.format(compensation.year)}
                  {annualCap !== null && ` sur ${euros.format(annualCap)}`} du{' '}
                  {formatDay(compensation.cycle.start)} au {formatDay(compensation.cycle.end)}
                </span>
              </>
            ) : (
              <Skeleton size="lg" variant="text" width="w-[60%]" />
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
