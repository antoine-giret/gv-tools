import { TPeriod } from '@repo/models';
import { saveAs } from 'file-saver';
import html2canvas from 'html2canvas-pro';
import { useEffect, useMemo, useState } from 'react';
import { match } from 'ts-pattern';

import { isNativeApp } from '../../../utils/native-app';

function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const uaDataMobile = (navigator as Navigator & { userAgentData?: { mobile?: boolean } })
    .userAgentData?.mobile;
  if (typeof uaDataMobile === 'boolean') return uaDataMobile;
  return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

// The web view of the Android app has no navigator.share and ignores downloads
async function shareFromApp(blob: Blob, filename: string) {
  const [{ Directory, Filesystem }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  const { uri } = await Filesystem.writeFile({
    path: filename,
    data: dataUrl,
    directory: Directory.Cache,
  });
  // Also rejects when the user closes the share sheet
  await Share.share({ files: [uri] }).catch((err) => console.warn(err));
}

type TShareResult = 'done' | 'unsupported' | 'needsUserActivation';

/**
 * Opens the native share sheet on mobile devices.
 * - done: shared or cancelled by the user
 * - unsupported: a fallback (download) should be used instead
 * - needsUserActivation: the browser refused because the user gesture expired
 *   (e.g. Firefox, as the image takes a while to render): ask for a new tap
 */
async function share(blob: Blob, filename: string): Promise<TShareResult> {
  if (isNativeApp()) {
    await shareFromApp(blob, filename);
    return 'done';
  }
  if (!isMobileDevice() || typeof navigator.share !== 'function') return 'unsupported';

  const file = new File([blob], filename, { type: blob.type || 'image/png' });
  const data: ShareData = { files: [file] };
  if (typeof navigator.canShare === 'function' && !navigator.canShare(data)) return 'unsupported';

  try {
    await navigator.share(data);
    return 'done';
  } catch (err) {
    // the user closed the share sheet: nothing more to do
    if (err instanceof DOMException && err.name === 'AbortError') return 'done';
    if (err instanceof DOMException && err.name === 'NotAllowedError') return 'needsUserActivation';
    console.warn(err);
    return 'unsupported';
  }
}

export type TPendingShare = { share: () => void; dismiss: () => void };

export function useExport({
  ready,
  period,
  title,
  onDone,
}: {
  onDone: () => void;
  period: TPeriod;
  ready: boolean;
  title?: string;
}) {
  const [exportRef, setExportRef] = useState<HTMLDivElement | null>(null);
  const [pendingFile, setPendingFile] = useState<{ blob: Blob; filename: string } | null>(null);
  const pendingShare = useMemo<TPendingShare | null>(() => {
    if (!pendingFile) return null;
    const { blob, filename } = pendingFile;

    return {
      // called from a tap, so the share sheet is allowed again
      share: () => {
        setPendingFile(null);
        share(blob, filename).then((result) => {
          if (result !== 'done') saveAs(blob, filename);
          onDone();
        });
      },
      dismiss: () => {
        setPendingFile(null);
        onDone();
      },
    };
  }, [pendingFile, onDone]);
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
      .with('year', () => `Mon année ${startDate.getFullYear()} à vélo`)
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

        const result = await share(blob, filename);
        if (result === 'needsUserActivation') {
          if (active) setPendingFile({ blob, filename });
          return;
        }
        if (result === 'unsupported') saveAs(blob, filename);
      } catch (err) {
        console.error(err);
      }

      if (active) onDone();
    }

    if (exportRef && ready) download(exportRef);

    return () => {
      active = false;
    };
  }, [exportRef, ready]);

  return { subtitle, setExportRef, pendingShare };
}
