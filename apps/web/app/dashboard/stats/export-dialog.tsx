import { ShareNetworkIcon } from '@phosphor-icons/react/ssr';
import { TPeriod } from '@repo/models';
import { Ref, useContext, useEffect, useRef, useState } from 'react';
import { match } from 'ts-pattern';

import { Button } from '../../components';
import { UserContext } from '../../context';
import { useNewH3Cells } from '../../hooks/queries/use-new-h3-cells';

import { CalendarExport } from './days-calendar/export';
import { DaysExport } from './days-export';
import { DistanceExport } from './distance/export';
import { GlobalStatsExport } from './global-stats/export';
import { useExport } from './hooks/export';
import { TValues } from './types';

type TImage = 'summary' | 'distance' | 'calendar' | 'days';

const images: { key: TImage; label: string; title?: string }[] = [
  { key: 'summary', label: 'Résumé' },
  { key: 'distance', label: 'Distance', title: 'distance' },
  { key: 'calendar', label: 'Calendrier', title: 'calendrier' },
  { key: 'days', label: 'Jours', title: 'jours' },
];

function isAvailable(image: TImage, period: TPeriod) {
  return match(image)
    .with('calendar', () => period.type === 'year' || period.type === 'month')
    .with('days', () => period.type !== 'week')
    .otherwise(() => true);
}

export function ExportDialog({
  period,
  values,
  fullPrevValues,
  onClose,
}: {
  fullPrevValues: TValues | null;
  onClose: () => void;
  period: TPeriod;
  values: TValues;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selected, select] = useState<TImage>('summary');
  const [downloading, setDownloading] = useState(false);
  const [chartReady, setChartReady] = useState(false);
  const { signedInUser } = useContext(UserContext);
  // Not awaited by the export: the tile is left out until the zones are known
  const { data: newH3Cells } = useNewH3Cells({ user: signedInUser, period });
  const {
    subtitle: periodLabel,
    setExportRef,
    pendingShare,
  } = useExport({
    ready: selected !== 'distance' || chartReady,
    title: images.find(({ key }) => key === selected)?.title,
    period,
    onDone: () => dialogRef.current?.close(),
  });

  // Mounted only while open
  useEffect(() => dialogRef.current?.showModal(), []);

  function render(image: TImage, ref: Ref<HTMLDivElement>, setReady?: (ready: boolean) => void) {
    return match(image)
      .with('summary', () => (
        <GlobalStatsExport
          newZones={newH3Cells?.size}
          period={period}
          periodLabel={periodLabel}
          prevValues={fullPrevValues}
          ref={ref}
          values={values}
        />
      ))
      .with('distance', () => (
        <DistanceExport
          period={period}
          periodLabel={periodLabel}
          prevValues={fullPrevValues}
          ref={ref}
          setReady={setReady}
          values={values}
        />
      ))
      .with('calendar', () => (
        <CalendarExport period={period} periodLabel={periodLabel} ref={ref} values={values} />
      ))
      .with('days', () => <DaysExport periodLabel={periodLabel} ref={ref} values={values} />)
      .exhaustive();
  }

  return (
    <>
      <dialog
        aria-labelledby="export-dialog-title"
        className="m-auto w-[min(40rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50"
        onClose={onClose}
        ref={dialogRef}
      >
        <div className="flex flex-col gap-6">
          <h2 className="font-display text-xl font-semibold" id="export-dialog-title">
            Exporter une image
          </h2>
          <fieldset className="flex flex-wrap justify-center gap-4" disabled={downloading}>
            <legend className="sr-only">Image à exporter</legend>
            {images
              .filter(({ key }) => isAvailable(key, period))
              .map(({ key, label }) => (
                <label
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-md p-1 outline-accent has-checked:outline-2 has-focus-visible:outline-offset-2"
                  key={key}
                >
                  <input
                    checked={selected === key}
                    className="sr-only"
                    name="export-image"
                    onChange={() => select(key)}
                    type="radio"
                  />
                  {/* 1080×1920 shown at 1/8 */}
                  <div aria-hidden inert className="h-[240px] w-[135px] overflow-hidden rounded-sm">
                    <div className="w-[1080px] origin-top-left scale-[0.125]">
                      {render(key, null)}
                    </div>
                  </div>
                  <span className="font-semibold">{label}</span>
                </label>
              ))}
          </fieldset>
          <div className="flex items-center justify-end gap-3">
            {pendingShare ? (
              <>
                <p className="mr-auto">Votre image est prête.</p>
                <Button label="Annuler" onClick={pendingShare.dismiss} variant="text" />
                <Button Icon={ShareNetworkIcon} label="Partager" onClick={pendingShare.share} />
              </>
            ) : (
              <>
                <Button
                  disabled={downloading}
                  label="Fermer"
                  onClick={() => dialogRef.current?.close()}
                  variant="text"
                />
                <Button
                  disabled={downloading}
                  Icon={ShareNetworkIcon}
                  label={downloading ? 'Export en cours…' : 'Exporter'}
                  onClick={() => setDownloading(true)}
                />
              </>
            )}
          </div>
        </div>
      </dialog>
      {downloading && (
        <div className="absolute top-[100%] left-0">
          {render(selected, setExportRef, setChartReady)}
        </div>
      )}
    </>
  );
}
