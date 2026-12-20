import { TrashIcon } from '@phosphor-icons/react/ssr';
import { FormEvent, ReactNode, useEffect, useRef } from 'react';

import { Button } from './button';

// Mounted only while open
export function FormDialog({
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

  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      aria-labelledby="form-dialog-title"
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
        <h2 className="font-display text-xl font-semibold" id="form-dialog-title">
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
