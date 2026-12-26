import { TUser } from '@repo/models';
import { useEffect, useRef, useState } from 'react';

import { Button, Input, Select } from '../../../components';
import { useSaveFmdConfig } from '../../../hooks/queries/use-fmd-configs';
import { ApiError } from '../../../utils/fetch-api';
import { defaultWeekdays, TFmdConfig, TFmdConfigType } from '../../../utils/fmd';
import { weekDays, weekDaysMap } from '../../stats/types';

const typeOptions: Array<{ label: string; value: TFmdConfigType }> = [
  { label: 'Forfait annuel fixe', value: 'fixed' },
  { label: 'Au kilomètre', value: 'perKm' },
  { label: 'Au jour', value: 'perDay' },
];

const amountLabels: { [key in TFmdConfigType]: string } = {
  fixed: 'Montant par an (€)',
  perKm: 'Montant par km (€)',
  perDay: 'Montant par jour (€)',
};

const toInput = (value: number | null | undefined) => (value == null ? '' : String(value));

export function ConfigDialog({
  config,
  user,
  onClose,
}: {
  config: TFmdConfig | undefined;
  onClose: () => void;
  user: TUser | null | undefined;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [type, setType] = useState<TFmdConfigType>(config?.type ?? 'perKm');
  const [amount, setAmount] = useState(toInput(config?.amount));
  const [annualCap, setAnnualCap] = useState(toInput(config?.annualCap));
  const [startDate, setStartDate] = useState(
    config?.startDate ?? `${new Date().getFullYear()}-01-01`,
  );
  const [endDate, setEndDate] = useState(config?.endDate ?? '');
  const [weekdays, setWeekdays] = useState(config?.weekdays ?? defaultWeekdays);
  const { mutate, isPending, error } = useSaveFmdConfig(user);

  // Mounted only while open
  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      aria-labelledby="config-dialog-title"
      className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50"
      onClose={onClose}
      ref={dialogRef}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          mutate(
            {
              id: config?.id,
              type,
              amount: Number(amount),
              annualCap: type !== 'fixed' && annualCap !== '' ? Number(annualCap) : null,
              startDate,
              endDate: endDate || null,
              weekdays,
            },
            { onSuccess: () => dialogRef.current?.close() },
          );
        }}
      >
        <h2 className="font-display text-xl font-semibold" id="config-dialog-title">
          {config ? 'Modifier la config' : 'Ajouter une config'}
        </h2>
        <Select
          id="fmd-type"
          label="Mode de calcul"
          onChange={setType}
          options={typeOptions}
          value={type}
        />
        <Input
          required
          id="fmd-amount"
          label={amountLabels[type]}
          onChange={setAmount}
          placeholder={type === 'perKm' ? '0,25' : type === 'perDay' ? '3,5' : '800'}
          type="number"
          value={amount}
        />
        {type !== 'fixed' && (
          <Input
            id="fmd-cap"
            label="Plafond par an (€, facultatif)"
            onChange={setAnnualCap}
            placeholder="800"
            type="number"
            value={annualCap}
          />
        )}
        <div className="grid grid-cols-2 gap-4">
          <Input
            required
            id="fmd-start"
            label="Début"
            onChange={setStartDate}
            placeholder=""
            type="date"
            value={startDate}
          />
          <Input
            id="fmd-end"
            label="Fin (facultatif)"
            onChange={setEndDate}
            placeholder=""
            type="date"
            value={endDate}
          />
        </div>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Jours de vélotaf</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {weekDays.map((day) => (
              <label
                className="flex items-center gap-1.5 pointer-coarse:min-h-11 text-sm capitalize"
                key={day}
              >
                <input
                  checked={weekdays.includes(day)}
                  className="accent-accent"
                  onChange={({ currentTarget: { checked } }) =>
                    setWeekdays((days) =>
                      checked ? [...days, day] : days.filter((value) => value !== day),
                    )
                  }
                  type="checkbox"
                />
                {weekDaysMap[day].shortLabel}
              </label>
            ))}
          </div>
        </fieldset>
        {weekdays.length === 0 && (
          <p className="text-sm text-red-700 dark:text-red-300">Cochez au moins un jour.</p>
        )}
        {error && (
          <p className="text-sm text-red-700 dark:text-red-300" role="alert">
            {error instanceof ApiError && error.status === 409
              ? 'Cette période chevauche une autre config.'
              : "La config n'a pas pu être enregistrée."}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button label="Annuler" onClick={() => dialogRef.current?.close()} variant="text" />
          <Button
            disabled={isPending || weekdays.length === 0 || (!!endDate && endDate < startDate)}
            label="Enregistrer"
            type="submit"
          />
        </div>
      </form>
    </dialog>
  );
}
