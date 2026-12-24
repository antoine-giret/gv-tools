import { TrashIcon } from '@phosphor-icons/react/ssr';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useContext, useState } from 'react';

import { FormDialog, IconButton, Input, Select } from '../../components';
import { UserContext } from '../../context';
import { sendTrace } from '../../hooks/queries/use-import-traces';
import { type TTraceType, useInvalidateTraces } from '../../hooks/queries/use-traces-list';
import type { TTracePoint } from '../../utils/trace-points';
import { typeOptions } from '../traces/trace-dialogs';

// The recording goes on until it is saved or deleted
export function FinishDialog({
  discard,
  finish,
  onClose,
  onContinue,
}: {
  discard: () => Promise<void>;
  finish: () => Promise<TTracePoint[][]>;
  onClose: () => void;
  onContinue: () => void;
}) {
  const { signedInUser } = useContext(UserContext);
  const userId = signedInUser?.id;
  const router = useRouter();
  const invalidate = useInvalidateTraces(userId);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<TTraceType>('other');
  const [deleting, setDeleting] = useState(false);
  const save = useMutation({
    // Fails right away without a network, instead of waiting for it
    networkMode: 'always',
    mutationFn: async () => {
      const result = await sendTrace(userId!, {
        title,
        type,
        source: 'app',
        segments: await finish(),
      });
      if ('refusal' in result) throw new Error(result.refusal);

      // Only once the server has it
      await discard();
      void invalidate();
      router.push(`/dashboard/traces/${result.id}`);
    },
  });
  const remove = useMutation({ networkMode: 'always', mutationFn: discard });

  if (deleting)
    return (
      <FormDialog
        error={remove.isError ? 'La suppression a échoué.' : null}
        key="delete"
        onClose={() => setDeleting(false)}
        onSubmit={() => remove.mutate(undefined, { onSuccess: onClose })}
        pending={remove.isPending}
        submit="delete"
        title="Supprimer le trajet"
      >
        <p>Supprimer définitivement ce trajet ? Il n&apos;a pas été enregistré dans vos traces.</p>
      </FormDialog>
    );

  return (
    <FormDialog
      action={
        <IconButton
          disabled={save.isPending}
          Icon={TrashIcon}
          label="Supprimer le trajet"
          onClick={() => setDeleting(true)}
        />
      }
      cancelLabel={save.isError ? 'Fermer' : 'Continuer'}
      error={
        save.isError
          ? `Trace non enregistrée : ${save.error.message} Elle reste sur ce téléphone.`
          : null
      }
      key="save"
      onCancel={save.isError ? undefined : onContinue}
      onClose={onClose}
      onSubmit={() => save.mutate()}
      pending={save.isPending}
      saveLabel={save.isError ? 'Réessayer' : 'Enregistrer'}
      submit="save"
      title="Terminer le trajet"
    >
      <Input
        id="record-title"
        label="Titre"
        onChange={setTitle}
        placeholder="Sans titre"
        value={title}
      />
      <Select id="record-type" label="Type" onChange={setType} options={typeOptions} value={type} />
    </FormDialog>
  );
}
