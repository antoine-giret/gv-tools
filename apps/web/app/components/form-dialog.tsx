import { ArrowsClockwiseIcon, TrashIcon } from '@phosphor-icons/react/ssr';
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
  saveDisabled,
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
  // While saving or deleting: nothing can be changed, nor the dialog closed
  pending: boolean;
  saveDisabled?: boolean;
  saveLabel?: string;
  submit: 'save' | 'delete';
  title: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Three actions, or the longer pending label, fit on the line of a phone
  const size = action || pending ? 'sm' : 'md';
  const close = () => dialogRef.current?.close('closed');
  const pendingLabel = submit === 'save' ? 'Enregistrement…' : 'Suppression…';

  useEffect(() => dialogRef.current?.showModal(), []);

  return (
    <dialog
      aria-labelledby="form-dialog-title"
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50"
      onCancel={(event) => {
        if (pending) event.preventDefault();
      }}
      onClose={({ currentTarget }) => {
        // A second Escape or back closes the dialog even when it is prevented
        if (pending && !currentTarget.returnValue) currentTarget.showModal();
        else onClose();
      }}
      ref={dialogRef}
    >
      <form
        aria-busy={pending}
        className="flex flex-col gap-6"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          onSubmit(close);
        }}
      >
        <h2 className="font-display text-xl font-semibold" id="form-dialog-title">
          {title}
        </h2>
        <fieldset
          className="flex min-w-0 flex-col gap-6 disabled:pointer-events-none disabled:opacity-50"
          disabled={pending}
        >
          {children}
        </fieldset>
        <p className="sr-only" role="status">
          {pending ? pendingLabel : null}
        </p>
        {error && (
          <p className="text-sm text-red-700 dark:text-red-300" role="alert">
            {error}
          </p>
        )}
        <div className="flex items-center justify-end gap-3">
          {action && <div className="mr-auto">{action}</div>}
          <Button
            disabled={pending}
            label={cancelLabel}
            onClick={() => {
              onCancel?.();
              close();
            }}
            size={size}
            variant="text"
          />
          {submit === 'save' ? (
            <Button
              disabled={pending || saveDisabled}
              // Short enough for three actions on a phone
              label={pending ? (action ? 'Envoi…' : pendingLabel) : saveLabel}
              loading={pending}
              size={size}
              type="submit"
            />
          ) : (
            <button
              className="flex h-control cursor-pointer items-center gap-2 rounded-md px-3 font-semibold text-red-700 outline-offset-2 outline-red-700 hover:bg-subtle focus-visible:outline-2 disabled:pointer-events-none disabled:text-muted dark:text-red-300 dark:outline-red-300"
              disabled={pending}
              type="submit"
            >
              {pending ? (
                <ArrowsClockwiseIcon aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <TrashIcon aria-hidden="true" className="size-4" />
              )}
              {pending ? pendingLabel : 'Supprimer'}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
