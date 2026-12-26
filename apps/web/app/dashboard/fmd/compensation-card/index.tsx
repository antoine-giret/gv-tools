import { GearSixIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react/ssr';
import { TCommuteToWork, TCommuteToWorkOccurencesMap, TPeriod } from '@repo/models';
import { useContext, useState } from 'react';

import { Button, Card, Menu, Skeleton } from '../../../components';
import { UserContext } from '../../../context';
import { useDeleteFmdConfig } from '../../../hooks/queries/use-fmd-configs';
import { getCompensation, getPeriodConfigs, TFmdConfig, toDayKey } from '../../../utils/fmd';
import { weekDays, weekDaysMap } from '../../stats/types';
import { euros, formatDay } from '../format';

import { ConfigDialog } from './config-dialog';

const rate = new Intl.NumberFormat('fr', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 3,
});
const monthFormat = new Intl.DateTimeFormat('fr', { month: 'long', year: 'numeric' });

const units = { fixed: 'an', perKm: 'km', perDay: 'jour' } as const;

export function CompensationCard({
  configs,
  period,
  commutesToWork,
  cyclesOccurrencesMap,
}: {
  commutesToWork: TCommuteToWork[] | undefined;
  cyclesOccurrencesMap: TCommuteToWorkOccurencesMap | undefined;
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
  const monthConfigs = getPeriodConfigs(configs ?? [], monthStart, monthEnd);

  // The amounts are at the top of the page, unless several configs share the month
  const month = monthConfigs.length > 1 ? { start: monthStart, end: monthEnd } : undefined;

  const visible = configs?.filter(
    (config) => !config.endDate || config.endDate >= today || monthConfigs.includes(config),
  );
  const past = configs?.filter((config) => !visible?.includes(config)) ?? [];

  const renderConfig = (config: TFmdConfig) => (
    <ConfigItem
      commutesToWork={commutesToWork}
      config={config}
      inMonth={monthConfigs.includes(config)}
      key={config.id}
      month={month}
      monthLabel={monthFormat.format(period.startDate)}
      occurrencesMap={cyclesOccurrencesMap}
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
              className="cursor-pointer self-start pointer-coarse:min-h-11 text-sm font-semibold text-accent hover:underline"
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
  inMonth,
  month,
  monthLabel,
  occurrencesMap,
  commutesToWork,
  onEdit,
  onDelete,
}: {
  commutesToWork: TCommuteToWork[] | undefined;
  config: TFmdConfig;
  inMonth: boolean;
  month: { end: string; start: string } | undefined;
  monthLabel: string;
  occurrencesMap: TCommuteToWorkOccurencesMap | undefined;
  onDelete: () => void;
  onEdit: () => void;
}) {
  const { type, amount, annualCap, startDate, endDate, weekdays } = config;
  const compensation =
    inMonth && month && type !== 'fixed' && occurrencesMap && commutesToWork
      ? getCompensation(config, month.start, month.end, occurrencesMap, commutesToWork)
      : undefined;

  return (
    <Card>
      <div
        className={`flex flex-col gap-2 rounded-md p-4 ${inMonth ? 'border-l-2 border-l-accent' : ''}`}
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
        {inMonth && month && type !== 'fixed' && (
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
