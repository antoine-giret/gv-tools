import { TrashIcon } from '@phosphor-icons/react/ssr';
import { FormEvent, ReactNode, useEffect, useRef } from 'react';

import { Button } from './button';

// Mounted only while open
export function FormDialog({
  action,
  cancelLabel = 'Annuler',
  children,
  error,
  onCancel,
  onClose,
  onSubmit,
  pending,
  saveLabel = 'Enregistrer',
  submit,
  title,
}: {
  // Next to the buttons, on the left
  action?: ReactNode;
  cancelLabel?: string;
  children: ReactNode;
  error: string | null;
  // Only from the button, before onClose
  onCancel?: () => void;
  onClose: () => void;
  onSubmit: (close: () => void) => void;
  pending: boolean;
  saveLabel?: string;
  submit: 'save' | 'delete';
  title: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Three actions fit on the line of a phone
  const size = action ? 'sm' : 'md';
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
          {action && <div className="mr-auto">{action}</div>}
          <Button
            label={cancelLabel}
            onClick={() => {
              onCancel?.();
              close();
            }}
            size={size}
            variant="text"
          />
          {submit === 'save' ? (
            <Button disabled={pending} label={saveLabel} size={size} type="submit" />
          ) : (
            <button
              className="flex h-control cursor-pointer items-center gap-2 rounded-md px-3 font-semibold text-red-700 outline-offset-2 outline-red-700 hover:bg-subtle focus-visible:outline-2 disabled:pointer-events-none disabled:text-muted dark:text-red-300 dark:outline-red-300"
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
