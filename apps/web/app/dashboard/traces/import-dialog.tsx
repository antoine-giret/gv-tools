import Link from 'next/link';
import { FormEvent, useContext, useEffect, useRef, useState } from 'react';

import { Button, Select } from '../../components';
import { UserContext } from '../../context';
import { TImportResult, useImportTraces } from '../../hooks/queries/use-import-traces';
import { TTraceType } from '../../hooks/queries/use-traces-list';

import { BikeSelect, useEditedBikeId } from './bike-select';
import { openedFromList } from './trace-card';
import { typeOptions } from './trace-dialogs';

// Mounted only while open. Closing it does not stop an import
export function ImportDialog({ onClose }: { onClose: () => void }) {
  const { signedInUser } = useContext(UserContext);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [type, setType] = useState<TTraceType>('other');
  const [bikeId, setBikeId] = useEditedBikeId();
  const [results, setResults] = useState<TImportResult[]>([]);
  const { mutate, isPending } = useImportTraces(signedInUser);

  useEffect(() => dialogRef.current?.showModal(), []);

  function submit(event: FormEvent) {
    event.preventDefault();
    setResults([]);
    mutate({
      files,
      type,
      bikeId,
      onResult: (result) => setResults((current) => [...current, result]),
    });
  }

  return (
    <dialog
      aria-labelledby="traces-import-title"
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-md bg-surface p-6 text-foreground backdrop:bg-black/50"
      onClose={onClose}
      ref={dialogRef}
    >
      <form className="flex flex-col gap-6" onSubmit={submit}>
        <h2 className="font-display text-xl font-semibold" id="traces-import-title">
          Importer des traces
        </h2>
        <div className="flex flex-col gap-1.5">
          <label className="block text-sm font-medium" htmlFor="traces-import-files">
            Fichiers GPX
          </label>
          {/* Every file can be picked: Android does not know the type of the GPX ones */}
          <input
            multiple
            required
            aria-describedby="traces-import-help"
            className="block w-full rounded-md text-sm outline-offset-2 outline-accent file:mr-3 file:h-control file:cursor-pointer file:rounded-md file:border-0 file:bg-subtle file:px-3 file:font-semibold file:text-accent focus-visible:outline-2"
            disabled={isPending}
            id="traces-import-files"
            onChange={({ currentTarget }) => {
              setFiles(Array.from(currentTarget.files ?? []));
              setResults([]);
            }}
            type="file"
          />
          <p className="text-sm text-muted" id="traces-import-help">
            Des activités exportées de Garmin ou Strava, par exemple. 25 Mo maximum par fichier.
          </p>
        </div>
        <Select
          disabled={isPending}
          id="traces-import-type"
          label="Type"
          onChange={setType}
          options={typeOptions}
          value={type}
        />
        <BikeSelect
          disabled={isPending}
          id="traces-import-bike"
          onChange={setBikeId}
          value={bikeId}
        />
        <ul
          aria-live="polite"
          className="flex max-h-60 flex-col gap-2 overflow-y-auto empty:hidden"
        >
          {results.map(({ name, message, traceId }, index) => (
            <li className="flex flex-col text-sm" key={index}>
              <span className="truncate font-medium">{name}</span>
              <span className="text-muted">
                {message}
                {traceId !== undefined && (
                  <>
                    {' · '}
                    <Link
                      className="font-semibold text-accent underline"
                      href={`/dashboard/traces/${traceId}`}
                      onClick={() => (openedFromList.current = true)}
                    >
                      Voir la trace
                    </Link>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-end gap-3">
          <Button label="Fermer" onClick={() => dialogRef.current?.close()} variant="text" />
          <Button
            disabled={isPending || files.length === 0}
            label={isPending ? 'Import en cours…' : 'Importer'}
            type="submit"
          />
        </div>
      </form>
    </dialog>
  );
}
