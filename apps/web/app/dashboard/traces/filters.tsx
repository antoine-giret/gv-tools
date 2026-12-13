import { useEffect, useRef } from 'react';

import { Button, Input, Select } from '../../components';
import { traceTypes, TTraceType } from '../../hooks/queries/use-traces-list';

import { traceTypesLabels } from './format';

const typeOptions: Array<{ label: string; value: TTraceType | 'all' }> = [
  { value: 'all', label: 'Tous les types' },
  ...traceTypes.map((value) => ({ value, label: traceTypesLabels[value] })),
];

type TFiltersProps = {
  onTitleChange: (value: string) => void;
  onTypeChange: (value: TTraceType | 'all') => void;
  title: string;
  type: TTraceType | 'all';
};

// Rendered inline on desktop and in the dialog on mobile, hence the id prefix
export function TraceFilters({
  idPrefix,
  title,
  type,
  onTitleChange,
  onTypeChange,
}: TFiltersProps & { idPrefix: string }) {
  return (
    <>
      <div className="grow">
        <Input
          id={`${idPrefix}-title`}
          label="Titre"
          onChange={onTitleChange}
          placeholder="Rechercher un titre"
          value={title}
        />
      </div>
      <div className="sm:w-48 sm:shrink-0">
        <Select
          id={`${idPrefix}-type`}
          label="Type"
          onChange={onTypeChange}
          options={typeOptions}
          value={type}
        />
      </div>
    </>
  );
}

export function FiltersDialog({
  onClose,
  onReset,
  ...props
}: TFiltersProps & { onClose: () => void; onReset: () => void }) {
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
        <TraceFilters idPrefix="traces-dialog" {...props} />
        <div className="flex items-center justify-between gap-3">
          <Button label="Réinitialiser" onClick={onReset} variant="text" />
          <Button label="Fermer" onClick={() => dialogRef.current?.close()} />
        </div>
      </div>
    </dialog>
  );
}
