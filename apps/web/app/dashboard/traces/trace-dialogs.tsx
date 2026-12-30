import { useContext, useState } from 'react';

import { FormDialog, Input, Select } from '../../components';
import { UserContext } from '../../context';
import {
  traceTypes,
  TTraceItem,
  TTraceType,
  useDeleteTrace,
  useUpdateTrace,
} from '../../hooks/queries/use-traces-list';
import { VisibilityField } from '../visibility';

import { BikeSelect } from './bike-select';
import { traceTypesLabels } from './format';

export const typeOptions = traceTypes.map((value) => ({ value, label: traceTypesLabels[value] }));

export function EditTraceDialog({ trace, onClose }: { onClose: () => void; trace: TTraceItem }) {
  const { signedInUser } = useContext(UserContext);
  const [title, setTitle] = useState(trace.title ?? '');
  const [type, setType] = useState<TTraceType>(trace.type ?? 'other');
  const [bikeId, setBikeId] = useState(trace.bikeId);
  const [isPublic, setIsPublic] = useState(trace.isPublic);
  const update = useUpdateTrace(signedInUser);

  return (
    <FormDialog
      error={update.isError ? "L'enregistrement a échoué." : null}
      onClose={onClose}
      onSubmit={(close) =>
        update.mutate({ id: trace.id, title, type, bikeId, isPublic }, { onSuccess: close })
      }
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
      <BikeSelect id="trace-bike" onChange={setBikeId} value={bikeId} />
      <VisibilityField checked={isPublic} kind="trace" onChange={setIsPublic} />
    </FormDialog>
  );
}

export function DeleteTraceDialog({
  trace: { id, photos, source },
  onClose,
  onDeleted,
}: {
  onClose: () => void;
  onDeleted: () => void;
  trace: TTraceItem;
}) {
  const { signedInUser } = useContext(UserContext);
  const remove = useDeleteTrace(signedInUser);

  return (
    <FormDialog
      error={remove.isError ? 'La suppression a échoué.' : null}
      onClose={onClose}
      onSubmit={() => remove.mutate(id, { onSuccess: onDeleted })}
      pending={remove.isPending}
      submit="delete"
      title="Supprimer la trace"
    >
      <p>
        Supprimer définitivement cette trace ?
        {photos.length > 0 && ' Ses photos seront aussi supprimées.'}
        {source === 'geovelo' && ' Elle sera aussi supprimée de Geovelo.'}
      </p>
    </FormDialog>
  );
}
