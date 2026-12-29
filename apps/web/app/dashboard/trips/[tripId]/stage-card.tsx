import { ArrowDownIcon, ArrowUpIcon, PencilSimpleIcon, TrashIcon } from '@phosphor-icons/react/ssr';

import { Menu } from '../../../components';
import { sortPhotos } from '../../../utils/trace-photos';
import { getSummary, type TStage } from '../../../utils/trips';
import { PhotoGallery } from '../../traces/photo-gallery';
import { TraceCard } from '../../traces/trace-card';
import { formatSummary } from '../format';

export function StageCard({
  color,
  focused,
  number,
  onDelete,
  onEdit,
  onMove,
  onToggle,
  stage,
  stagesCount,
}: {
  color: string;
  focused: boolean;
  number: number;
  onDelete: () => void;
  onEdit: () => void;
  onMove: (offset: -1 | 1) => void;
  onToggle: () => void;
  stage: TStage;
  stagesCount: number;
}) {
  const { departure, arrival, description, traces } = stage;
  const name = `${departure} → ${arrival}`;
  const photos = sortPhotos(
    traces.flatMap(({ id: traceId, photos }) => photos.map((photo) => ({ ...photo, traceId }))),
  );
  const summary = formatSummary(getSummary([stage]));
  const heading = (
    <>
      <span className="text-sm text-muted">Étape {number}</span>
      <span className="font-semibold">{name}</span>
    </>
  );

  return (
    <div
      className={`flex flex-col gap-2 rounded-md border border-l-4 bg-surface p-4 ${focused ? 'border-foreground' : 'border-line'}`}
      style={{ borderLeftColor: color }}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 grow break-words">
          {traces.some(({ geometry }) => geometry) ? (
            <button
              aria-pressed={focused}
              className="flex w-full cursor-pointer flex-col rounded-sm text-left outline-offset-2 outline-accent hover:underline focus-visible:outline-2"
              onClick={onToggle}
              title="Voir sur la carte"
              type="button"
            >
              {heading}
            </button>
          ) : (
            <span className="flex flex-col">{heading}</span>
          )}
        </h3>
        <Menu
          items={[
            { Icon: PencilSimpleIcon, label: 'Modifier', onClick: onEdit },
            ...(number > 1
              ? [{ Icon: ArrowUpIcon, label: 'Monter', onClick: () => onMove(-1) }]
              : []),
            ...(number < stagesCount
              ? [{ Icon: ArrowDownIcon, label: 'Descendre', onClick: () => onMove(1) }]
              : []),
            { danger: true, Icon: TrashIcon, label: 'Supprimer', onClick: onDelete },
          ]}
          label={`Actions : étape ${number}, ${name}`}
        />
      </div>
      {summary && <p className="text-sm text-muted">{summary}</p>}
      {description && <p className="whitespace-pre-line break-words">{description}</p>}
      {photos.length > 0 && (
        <PhotoGallery
          className="overflow-x-auto"
          label={`Photos : étape ${number}`}
          photos={photos}
        />
      )}
      {traces.length > 0 && (
        <details>
          <summary className="cursor-pointer pointer-coarse:py-3 text-sm font-semibold text-accent">
            {traces.length > 1 ? `${traces.length} traces` : '1 trace'}
          </summary>
          <ul className="mt-3 flex flex-col gap-3">
            {traces.map((trace) => (
              <li key={trace.id}>
                <TraceCard trace={trace} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
