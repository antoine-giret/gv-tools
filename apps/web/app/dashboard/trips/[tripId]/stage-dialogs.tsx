import { ArrowDownIcon, ArrowUpIcon, XIcon } from '@phosphor-icons/react/ssr';
import { useContext, useState } from 'react';

import { FormDialog, IconButton, Input, Textarea } from '../../../components';
import { UserContext } from '../../../context';
import { useDeleteStage, useSaveStage } from '../../../hooks/queries/use-trips';
import { ApiError } from '../../../utils/fetch-api';
import {
  DESCRIPTION_MAX_LENGTH,
  getSummary,
  insertTrace,
  moveItem,
  NAME_MAX_LENGTH,
  type TStage,
  type TTrip,
} from '../../../utils/trips';
import { formatTraceDetails } from '../../traces/format';

import { TracePicker } from './trace-picker';

// Adds a stage at the end of the trip, or edits the given one
export function StageDialog({
  onClose,
  stage,
  trip,
  trips,
}: {
  onClose: () => void;
  stage: TStage | undefined;
  trip: TTrip;
  trips: TTrip[];
}) {
  const { signedInUser } = useContext(UserContext);
  const [departure, setDeparture] = useState(stage?.departure ?? trip.stages.at(-1)?.arrival ?? '');
  const [arrival, setArrival] = useState(stage?.arrival ?? '');
  const [description, setDescription] = useState(stage?.description ?? '');
  const [traces, setTraces] = useState(stage?.traces ?? []);
  const [startDate, setStartDate] = useState(stage?.startDate ?? '');
  const [endDate, setEndDate] = useState(stage?.endDate ?? '');
  const [distance, setDistance] = useState(stage?.distance ? `${stage.distance / 1000}` : '');
  // Where the search for traces starts: around this stage, or from the last day of the trip
  const [firstDay] = useState(
    () => (stage && getSummary([stage]).startDate) ?? getSummary(trip.stages).endDate,
  );
  const { mutate, isPending, error } = useSaveStage(signedInUser, trip.id);
  const usedTraces = new Map(
    trips.flatMap(({ stages, title }) =>
      stages
        .filter(({ id }) => id !== stage?.id)
        .flatMap(({ traces }) => traces.map(({ id }) => [id, title] as const)),
    ),
  );

  return (
    <FormDialog
      error={
        error
          ? error instanceof ApiError && error.status === 409
            ? 'Une des traces a été supprimée ou est déjà dans une autre étape. Retirez-la et réessayez.'
            : "L'enregistrement a échoué."
          : null
      }
      onClose={onClose}
      onSubmit={(close) =>
        mutate(
          {
            id: stage?.id,
            departure,
            arrival,
            description,
            traceIds: traces.map(({ id }) => id),
            startDate: startDate || null,
            endDate: (startDate && endDate) || null,
            distance: Math.round(Number(distance) * 1000) || null,
          },
          { onSuccess: close },
        )
      }
      pending={isPending}
      submit="save"
      title={stage ? "Modifier l'étape" : 'Ajouter une étape'}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          required
          id="stage-departure"
          label="Départ"
          maxLength={NAME_MAX_LENGTH}
          onChange={setDeparture}
          placeholder="Nantes"
          value={departure}
        />
        <Input
          required
          id="stage-arrival"
          label="Arrivée"
          maxLength={NAME_MAX_LENGTH}
          onChange={setArrival}
          placeholder="Angers"
          value={arrival}
        />
      </div>
      <Textarea
        id="stage-description"
        label="Description (facultative)"
        maxLength={DESCRIPTION_MAX_LENGTH}
        onChange={setDescription}
        value={description}
      />
      <fieldset className="flex min-w-0 flex-col gap-3">
        <legend className="mb-1.5 text-sm font-medium">Traces</legend>
        {traces.length > 0 && (
          <ol className="flex flex-col gap-1">
            {traces.map((trace, index) => {
              const title = trace.title || 'Sans titre';

              return (
                <li className="flex items-center gap-1 rounded-md bg-subtle pl-3" key={trace.id}>
                  <span className="flex min-w-0 grow flex-col py-1">
                    <span className="truncate text-sm font-semibold">{title}</span>
                    <span className="truncate text-xs text-muted">{formatTraceDetails(trace)}</span>
                  </span>
                  <IconButton
                    disabled={index === 0}
                    Icon={ArrowUpIcon}
                    label={`Monter ${title}`}
                    onClick={() => setTraces(moveItem(traces, index, -1))}
                  />
                  <IconButton
                    disabled={index === traces.length - 1}
                    Icon={ArrowDownIcon}
                    label={`Descendre ${title}`}
                    onClick={() => setTraces(moveItem(traces, index, 1))}
                  />
                  <IconButton
                    Icon={XIcon}
                    label={`Retirer ${title}`}
                    onClick={() => setTraces(traces.filter(({ id }) => id !== trace.id))}
                  />
                </li>
              );
            })}
          </ol>
        )}
        {signedInUser?.geoveloId === null ? (
          <p className="text-sm text-muted">
            Liez votre compte Geovelo, depuis « Mon compte », pour ajouter des traces.
          </p>
        ) : (
          <TracePicker
            firstDay={firstDay}
            onToggle={(trace) =>
              setTraces((current) =>
                current.some(({ id }) => id === trace.id)
                  ? current.filter(({ id }) => id !== trace.id)
                  : insertTrace(current, trace),
              )
            }
            selectedIds={traces.map(({ id }) => id)}
            usedTraces={usedTraces}
          />
        )}
      </fieldset>
      {traces.length === 0 && (
        <fieldset className="grid grid-cols-2 gap-4">
          <legend className="mb-1.5 text-sm font-medium">Sans trace (facultatif)</legend>
          <Input
            id="stage-start"
            label="Premier jour"
            onChange={(value) => {
              setStartDate(value);
              // The same day unless another one was chosen
              if (!endDate || endDate === startDate || endDate < value) setEndDate(value);
            }}
            placeholder=""
            type="date"
            value={startDate}
          />
          <Input
            disabled={!startDate}
            id="stage-end"
            label="Dernier jour"
            min={startDate}
            onChange={setEndDate}
            placeholder=""
            type="date"
            value={endDate}
          />
          <Input
            id="stage-distance"
            label="Distance (km)"
            min="0"
            onChange={setDistance}
            placeholder="85"
            type="number"
            value={distance}
          />
        </fieldset>
      )}
    </FormDialog>
  );
}

export function DeleteStageDialog({
  onClose,
  stage,
  tripId,
}: {
  onClose: () => void;
  stage: TStage;
  tripId: number;
}) {
  const { signedInUser } = useContext(UserContext);
  const remove = useDeleteStage(signedInUser, tripId);

  return (
    <FormDialog
      error={remove.isError ? 'La suppression a échoué.' : null}
      onClose={onClose}
      onSubmit={(close) => remove.mutate(stage.id, { onSuccess: close })}
      pending={remove.isPending}
      submit="delete"
      title="Supprimer l'étape"
    >
      <p>
        Supprimer l'étape {stage.departure} → {stage.arrival} ? Ses traces, elles, sont conservées.
      </p>
    </FormDialog>
  );
}
