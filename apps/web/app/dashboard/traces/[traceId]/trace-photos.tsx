import { useContext, useState } from 'react';

import { ImagePicker } from '../../../components';
import { UserContext } from '../../../context';
import { useAddPhotos } from '../../../hooks/queries/use-trace-photos';
import type { TTraceItem } from '../../../hooks/queries/use-traces-list';
import { PHOTOS_MAX } from '../../../utils/trace-photos';
import { PhotoGallery } from '../photo-gallery';

export function TracePhotos({ trace: { id: traceId, photos } }: { trace: TTraceItem }) {
  const { signedInUser } = useContext(UserContext);
  const add = useAddPhotos(signedInUser, traceId);
  // Beyond the maximum: not sent
  const [ignored, setIgnored] = useState(0);
  const left = PHOTOS_MAX - photos.length;
  const failed = add.data ?? 0;

  function pick(files: File[]) {
    if (files.length === 0) return;

    setIgnored(Math.max(0, files.length - left));
    add.mutate(files.slice(0, left));
  }

  return (
    <section aria-labelledby="photos-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-muted" id="photos-title">
          Photos
        </h2>
        {left > 0 && (
          <ImagePicker multiple disabled={add.isPending} label="Ajouter des photos" onPick={pick} />
        )}
      </div>
      <p className="text-sm text-muted empty:hidden" role="status">
        {add.isPending
          ? `Envoi des photos : ${add.done} sur ${add.variables.length}…`
          : left <= 0
            ? `Le maximum de ${PHOTOS_MAX} photos est atteint.`
            : null}
      </p>
      {!add.isPending && failed + ignored > 0 && (
        <div className="text-sm text-red-700 dark:text-red-300" role="alert">
          {failed > 0 && (
            <p>
              {failed > 1
                ? `${failed} photos n'ont pas pu être ajoutées.`
                : "1 photo n'a pas pu être ajoutée."}
            </p>
          )}
          {ignored > 0 && (
            <p>
              {ignored > 1 ? `${ignored} photos ignorées` : '1 photo ignorée'} : {PHOTOS_MAX} au
              maximum par trace.
            </p>
          )}
        </div>
      )}
      {photos.length > 0 && (
        <PhotoGallery
          deletable
          className="flex-wrap"
          label="Photos de la trace"
          photos={photos.map((photo) => ({ ...photo, traceId }))}
        />
      )}
    </section>
  );
}
