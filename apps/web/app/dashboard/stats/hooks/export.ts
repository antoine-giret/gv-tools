import { TPeriod } from '@repo/models';
import { saveAs } from 'file-saver';
import html2canvas from 'html2canvas-pro';
import { useEffect, useMemo, useState } from 'react';
import { match } from 'ts-pattern';

function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const uaDataMobile = (navigator as Navigator & { userAgentData?: { mobile?: boolean } })
    .userAgentData?.mobile;
  if (typeof uaDataMobile === 'boolean') return uaDataMobile;
  return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

/**
 * Opens the native share sheet on mobile devices.
 * Returns true if the share was handled (shared or cancelled by the user),
 * false if a fallback (download) should be used instead.
 */
async function share(blob: Blob, filename: string): Promise<boolean> {
  if (!isMobileDevice() || typeof navigator.share !== 'function') return false;

  const file = new File([blob], filename, { type: blob.type || 'image/png' });
  const data: ShareData = { files: [file] };
  if (typeof navigator.canShare === 'function' && !navigator.canShare(data)) return false;

  try {
    await navigator.share(data);
    return true;
  } catch (err) {
    // the user closed the share sheet: nothing more to do
    if (err instanceof DOMException && err.name === 'AbortError') return true;
    // e.g. NotAllowedError (user activation expired): fall back to download
    console.warn(err);
    return false;
  }
}

export function useExport({
  ready,
  period,
  title,
  setDownloading,
}: {
  period: TPeriod;
  ready: boolean;
  title?: string;
  setDownloading: (downloading: boolean) => void;
}) {
  const [exportRef, setExportRef] = useState<HTMLDivElement | null>(null);
  const startAndEndDateDuringSameYear = useMemo(() => {
    return period.startDate.getFullYear() === period.endDate.getFullYear();
  }, [period]);
  const startAndEndDateDuringSameMonth = useMemo(() => {
    return (
      startAndEndDateDuringSameYear && period.startDate.getMonth() === period.endDate.getMonth()
    );
  }, [startAndEndDateDuringSameYear, period]);
  const subtitle = useMemo(() => {
    const { type, startDate, endDate } = period;

    return match(type)
      .with(
        'week',
        () =>
          `Du ${new Intl.DateTimeFormat('fr', { day: '2-digit', month: startAndEndDateDuringSameMonth ? undefined : 'short', year: startAndEndDateDuringSameYear ? undefined : 'numeric' }).format(startDate)} au ${new Intl.DateTimeFormat('fr', { day: '2-digit', month: 'short', year: 'numeric' }).format(endDate)}`,
      )
      .with('month', () =>
        new Intl.DateTimeFormat('fr', { month: 'long', year: 'numeric' }).format(startDate),
      )
      .with('year', () => new Intl.DateTimeFormat('fr', { year: 'numeric' }).format(startDate))
      .with('allTime', () => `Depuis ${period.startDate.getFullYear()}`)
      .exhaustive();
  }, [period, startAndEndDateDuringSameYear, startAndEndDateDuringSameMonth]);

  useEffect(() => {
    let active = true;

    async function download(ref: HTMLDivElement) {
      try {
        const canvas = await html2canvas(ref, { scale: 1, width: 1080 });

        const blob = await new Promise<Blob>((resolve, reject) => {
          try {
            canvas.toBlob(
              (blob) => {
                if (!blob) throw new Error('no blob');
                else resolve(blob);
              },
              'image/png',
              1.0,
            );
          } catch (err) {
            reject(err);
          }
        });

        if (!blob) throw new Error('no blob');

        const { type, startDate, endDate } = period;

        const _subtitle = match(type)
          .with('week', () =>
            [
              new Intl.DateTimeFormat('fr', { day: '2-digit', month: '2-digit', year: 'numeric' })
                .format(startDate)
                .replaceAll('/', '_'),
              new Intl.DateTimeFormat('fr', { day: '2-digit', month: '2-digit', year: 'numeric' })
                .format(endDate)
                .replaceAll('/', '_'),
            ].join('-'),
          )
          .with('month', () =>
            new Intl.DateTimeFormat('fr', { month: 'long', year: 'numeric' })
              .format(startDate)
              .toLowerCase()
              .replaceAll(' ', '_'),
          )
          .with('year', () => new Intl.DateTimeFormat('fr', { year: 'numeric' }).format(startDate))
          .with('allTime', () => '')
          .exhaustive();

        const filename = `${['mon_activite_velo', _subtitle, title || ''].filter(Boolean).join('-')}.png`;

        if (!(await share(blob, filename))) saveAs(blob, filename);
      } catch (err) {
        console.error(err);
      }

      if (active) setDownloading(false);
    }

    if (exportRef && ready) download(exportRef);

    return () => {
      active = false;
    };
  }, [exportRef, ready]);

  return { title: 'Mon activité vélo', subtitle, setExportRef };
}
