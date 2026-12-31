import { useContext, useEffect, useRef } from 'react';

import { Button, Input, Select } from '../../components';
import { UserContext } from '../../context';
import { useBikes } from '../../hooks/queries/use-bikes';
import {
  traceDistances,
  traceTypes,
  TTraceDistance,
  TTraceType,
} from '../../hooks/queries/use-traces-list';
import { getBikeLabel } from '../../utils/bikes';

import { traceTypesLabels } from './format';

const typeOptions: Array<{ label: string; value: TTraceType | 'all' }> = [
  { value: 'all', label: 'Tous les types' },
  ...traceTypes.map((value) => ({ value, label: traceTypesLabels[value] })),
];

const distanceOptions: Array<{ label: string; value: TTraceDistance | 'all' }> = [
  { value: 'all', label: 'Toutes les distances' },
  ...traceDistances.map((value) => ({ value, label: `Plus de ${value} km` })),
];

type TFiltersProps = {
  bike: string;
  distance: TTraceDistance | 'all';
  onBikeChange: (value: string) => void;
  onDistanceChange: (value: TTraceDistance | 'all') => void;
  onTitleChange: (value: string) => void;
  onTypeChange: (value: TTraceType | 'all') => void;
  title: string;
  type: TTraceType | 'all';
};

export function FiltersDialog({
  onClose,
  onReset,
  bike,
  onBikeChange,
  distance,
  onDistanceChange,
  title,
  type,
  onTitleChange,
  onTypeChange,
}: TFiltersProps & { onClose: () => void; onReset: () => void }) {
  const { signedInUser } = useContext(UserContext);
  const { data: bikes } = useBikes(signedInUser);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Mounted only while open
  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      aria-labelledby="traces-filters-title"
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50"
      onClose={onClose}
      ref={dialogRef}
    >
      <div className="flex flex-col gap-6">
        <h2 className="font-display text-xl font-semibold" id="traces-filters-title">
          Filtres
        </h2>
        <Input
          id="traces-filter-title"
          label="Titre"
          onChange={onTitleChange}
          placeholder="Rechercher un titre"
          value={title}
        />
        <Select
          id="traces-filter-type"
          label="Type"
          onChange={onTypeChange}
          options={typeOptions}
          value={type}
        />
        <Select
          id="traces-filter-distance"
          label="Distance"
          onChange={onDistanceChange}
          options={distanceOptions}
          value={distance}
        />
        {!!bikes?.length && (
          <Select
            id="traces-filter-bike"
            label="Vélo"
            onChange={onBikeChange}
            options={[
              { value: 'all', label: 'Tous les vélos' },
              { value: 'none', label: 'Sans vélo' },
              ...bikes.map((bike) => ({ value: `${bike.id}`, label: getBikeLabel(bike) })),
            ]}
            value={bike}
          />
        )}
        <div className="flex items-center justify-between gap-3">
          <Button label="Réinitialiser" onClick={onReset} variant="text" />
          <Button label="Fermer" onClick={() => dialogRef.current?.close()} />
        </div>
      </div>
    </dialog>
  );
}
