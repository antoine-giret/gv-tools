import { TrashIcon } from '@phosphor-icons/react/ssr';
import { useContext, useEffect, useRef, useState } from 'react';

import { Button, Input, Select } from '../../components';
import { UserContext } from '../../context';
import {
  traceTypes,
  TTraceItem,
  TTraceType,
  useDeleteTrace,
  useUpdateTrace,
} from '../../hooks/queries/use-traces-list';
import { TraceMap } from '../fmd/calendar/trace-map';

import { formatTraceDetails, traceTypesLabels } from './format';

const typeOptions = traceTypes.map((value) => ({ value, label: traceTypesLabels[value] }));

export function TraceDialog({ trace, onClose }: { onClose: () => void; trace: TTraceItem }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { signedInUser } = useContext(UserContext);
  const [title, setTitle] = useState(trace.title ?? '');
  const [type, setType] = useState<TTraceType>(trace.type ?? 'other');
  const [confirmingDeletion, setConfirmingDeletion] = useState(false);
  const update = useUpdateTrace(signedInUser);
  const remove = useDeleteTrace(signedInUser);
  const pending = update.isPending || remove.isPending;
  const close = () => dialogRef.current?.close();

  // Mounted only while open
  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      aria-labelledby="trace-dialog-title"
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50"
      onClose={onClose}
      ref={dialogRef}
    >
      <form
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          update.mutate({ id: trace.id, title, type }, { onSuccess: close });
        }}
      >
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-semibold" id="trace-dialog-title">
            {trace.title || 'Sans titre'}
          </h2>
          <p className="text-sm text-muted">{formatTraceDetails(trace)}</p>
        </div>
        {trace.geometry && <TraceMap geometry={trace.geometry} />}
        <Input
          id="trace-title"
          label="Titre"
          onChange={setTitle}
          placeholder="Sans titre"
          value={title}
        />
        <Select
          id="trace-type"
          label="Type"
          onChange={setType}
          options={typeOptions}
          value={type}
        />
        {(update.isError || remove.isError) && (
          <p className="text-sm text-red-700 dark:text-red-300" role="alert">
            {update.isError ? "L'enregistrement a échoué." : 'La suppression a échoué.'}
          </p>
        )}
        {confirmingDeletion ? (
          <div className="flex flex-col gap-3 rounded-md border border-line p-3">
            <p className="text-sm">
              Supprimer définitivement cette trace ? Elle sera aussi supprimée de Geovelo.
            </p>
            <div className="flex items-center justify-end gap-3">
              <Button label="Annuler" onClick={() => setConfirmingDeletion(false)} variant="text" />
              <DeleteButton
                disabled={pending}
                onClick={() => remove.mutate(trace.id, { onSuccess: close })}
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <DeleteButton disabled={pending} onClick={() => setConfirmingDeletion(true)} />
            <div className="flex items-center gap-3">
              <Button label="Fermer" onClick={close} variant="text" />
              <Button disabled={pending} label="Enregistrer" type="submit" />
            </div>
          </div>
        )}
      </form>
    </dialog>
  );
}

function DeleteButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-3 font-semibold text-red-700 outline-offset-2 outline-red-700 hover:bg-subtle focus-visible:outline-2 disabled:pointer-events-none disabled:text-muted dark:text-red-300 dark:outline-red-300"
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <TrashIcon aria-hidden="true" className="size-4" />
      Supprimer
    </button>
  );
}
