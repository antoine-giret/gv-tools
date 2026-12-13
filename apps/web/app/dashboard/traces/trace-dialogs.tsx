import { TrashIcon } from '@phosphor-icons/react/ssr';
import { FormEvent, ReactNode, useContext, useEffect, useRef, useState } from 'react';

import { Button, Input, Select } from '../../components';
import { UserContext } from '../../context';
import {
  traceTypes,
  TTraceItem,
  TTraceType,
  useDeleteTrace,
  useUpdateTrace,
} from '../../hooks/queries/use-traces-list';

import { traceTypesLabels } from './format';

const typeOptions = traceTypes.map((value) => ({ value, label: traceTypesLabels[value] }));

function TraceDialog({
  children,
  error,
  onClose,
  onSubmit,
  pending,
  submit,
  title,
}: {
  children: ReactNode;
  error: string | null;
  onClose: () => void;
  onSubmit: (close: () => void) => void;
  pending: boolean;
  submit: 'save' | 'delete';
  title: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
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
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          onSubmit(close);
        }}
      >
        <h2 className="font-display text-xl font-semibold" id="trace-dialog-title">
          {title}
        </h2>
        {children}
        {error && (
          <p className="text-sm text-red-700 dark:text-red-300" role="alert">
            {error}
          </p>
        )}
        <div className="flex items-center justify-end gap-3">
          <Button label="Annuler" onClick={close} variant="text" />
          {submit === 'save' ? (
            <Button disabled={pending} label="Enregistrer" type="submit" />
          ) : (
            <button
              className="flex h-9 cursor-pointer items-center gap-2 rounded-md px-3 font-semibold text-red-700 outline-offset-2 outline-red-700 hover:bg-subtle focus-visible:outline-2 disabled:pointer-events-none disabled:text-muted dark:text-red-300 dark:outline-red-300"
              disabled={pending}
              type="submit"
            >
              <TrashIcon aria-hidden="true" className="size-4" />
              Supprimer
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}

export function EditTraceDialog({ trace, onClose }: { onClose: () => void; trace: TTraceItem }) {
  const { signedInUser } = useContext(UserContext);
  const [title, setTitle] = useState(trace.title ?? '');
  const [type, setType] = useState<TTraceType>(trace.type ?? 'other');
  const update = useUpdateTrace(signedInUser);

  return (
    <TraceDialog
      error={update.isError ? "L'enregistrement a échoué." : null}
      onClose={onClose}
      onSubmit={(close) => update.mutate({ id: trace.id, title, type }, { onSuccess: close })}
      pending={update.isPending}
      submit="save"
      title="Modifier la trace"
    >
      <Input
        id="trace-title"
        label="Titre"
        onChange={setTitle}
        placeholder="Sans titre"
        value={title}
      />
      <Select id="trace-type" label="Type" onChange={setType} options={typeOptions} value={type} />
    </TraceDialog>
  );
}

export function DeleteTraceDialog({
  traceId,
  onClose,
  onDeleted,
}: {
  onClose: () => void;
  onDeleted: () => void;
  traceId: number;
}) {
  const { signedInUser } = useContext(UserContext);
  const remove = useDeleteTrace(signedInUser);

  return (
    <TraceDialog
      error={remove.isError ? 'La suppression a échoué.' : null}
      onClose={onClose}
      onSubmit={() => remove.mutate(traceId, { onSuccess: onDeleted })}
      pending={remove.isPending}
      submit="delete"
      title="Supprimer la trace"
    >
      <p>Supprimer définitivement cette trace ? Elle sera aussi supprimée de Geovelo.</p>
    </TraceDialog>
  );
}
