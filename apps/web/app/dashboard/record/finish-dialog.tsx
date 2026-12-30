import { TrashIcon } from '@phosphor-icons/react/ssr';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useContext, useState } from 'react';

import { FormDialog, IconButton, Input, Select } from '../../components';
import { UserContext } from '../../context';
import { sendTrace } from '../../hooks/queries/use-import-traces';
import { type TTraceType, useInvalidateTraces } from '../../hooks/queries/use-traces-list';
import { MIN_DISTANCE_M } from '../../utils/recording';
import type { TTracePoint } from '../../utils/trace-points';
import { BikeSelect, useEditedBikeId } from '../traces/bike-select';
import { typeOptions } from '../traces/trace-dialogs';
import { VisibilityField } from '../visibility';

// The recording goes on until it is saved or deleted
export function FinishDialog({
  defaults,
  discard,
  distance,
  finish,
  onClose,
  onContinue,
}: {
  defaults: { title: string; type: TTraceType };
  discard: () => Promise<void>;
  // Meters, as shown while recording
  distance: number;
  finish: () => Promise<TTracePoint[][]>;
  onClose: () => void;
  onContinue: () => void;
}) {
  const { signedInUser } = useContext(UserContext);
  const userId = signedInUser?.id;
  const router = useRouter();
  const invalidate = useInvalidateTraces(userId);
  const [editedTitle, setTitle] = useState<string | null>(null);
  const [editedType, setType] = useState<TTraceType | null>(null);
  // The defaults follow the last points until the user changes them
  const title = editedTitle ?? defaults.title;
  const type = editedType ?? defaults.type;
  const [bikeId, setBikeId] = useEditedBikeId();
  const [isPublic, setIsPublic] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const save = useMutation({
    // Fails right away without a network, instead of waiting for it
    networkMode: 'always',
    mutationFn: async () => {
      const result = await sendTrace(userId!, {
        title,
        type,
        bikeId,
        isPublic,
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
  // Until the page of the trace is shown
  const saving = save.isPending || save.isSuccess;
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

  // Not once saving: the points are deleted before the dialog closes
  if (distance < MIN_DISTANCE_M && save.isIdle)
    return (
      <FormDialog
        cancelLabel="Continuer"
        error={remove.isError ? 'La suppression a échoué.' : null}
        key="short"
        onCancel={onContinue}
        onClose={onClose}
        onSubmit={() => remove.mutate(undefined, { onSuccess: onClose })}
        pending={remove.isPending}
        submit="delete"
        title="Trajet trop court"
      >
        <p>
          Un trajet de moins de {MIN_DISTANCE_M} m ne peut pas être enregistré. Celui-ci fait{' '}
          {Math.floor(distance)} m : continuez-le ou supprimez-le.
        </p>
      </FormDialog>
    );

  return (
    <FormDialog
      action={
        <IconButton
          disabled={saving}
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
      onSubmit={() => {
        // What is saved stays shown once the points are deleted
        setTitle(title);
        setType(type);
        save.mutate();
      }}
      pending={saving}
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
      <BikeSelect id="record-bike" onChange={setBikeId} value={bikeId} />
      <VisibilityField checked={isPublic} kind="trace" onChange={setIsPublic} />
    </FormDialog>
  );
}
