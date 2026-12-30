'use client';

import { useMemo, useRef, useState } from 'react';

import { PublicPhotoGallery } from '../../../../dashboard/traces/photo-gallery';
import { TripsMap, type TTripLines } from '../../../../dashboard/trips/trips-map';

export function PublicStages({
  color,
  stages,
  userId,
}: {
  color: string;
  stages: {
    description: string;
    geometries: GeoJSON.LineString[];
    name: string;
    photoIds: string[];
    summary: string;
  }[];
  userId: string;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  // The number of the stage
  const [focused, setFocused] = useState<number | null>(null);
  const lines = useMemo<TTripLines>(
    () => ({
      type: 'FeatureCollection',
      features: stages.flatMap(({ geometries }, index) =>
        geometries.map((geometry) => ({
          type: 'Feature',
          geometry,
          properties: { id: index + 1, color },
        })),
      ),
    }),
    [color, stages],
  );
  const hasMap = lines.features.length > 0;

  function toggleStage(number: number) {
    setFocused((current) => (current === number ? null : number));
    // The map is above the stages on a small screen
    mapRef.current?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <div className={`grid gap-6 ${hasMap ? 'lg:grid-cols-2 lg:items-start' : ''}`}>
      {hasMap && (
        <div className="scroll-mt-20 lg:sticky lg:top-20" ref={mapRef}>
          <TripsMap
            showEnds
            className="h-80 lg:h-[calc(100vh-7rem)]"
            focusedId={focused}
            label="Carte du voyage"
            lines={lines}
            onSelect={setFocused}
          />
        </div>
      )}
      <section aria-labelledby="stages-title" className="flex min-w-0 flex-col gap-3">
        <h2 className="font-display text-xl font-semibold text-muted" id="stages-title">
          Étapes
        </h2>
        {stages.length === 0 && <p className="text-muted">Aucune étape.</p>}
        <ol className="flex flex-col gap-3">
          {stages.map(({ description, geometries, name, photoIds, summary }, index) => {
            const number = index + 1;
            const heading = (
              <>
                <span className="text-sm text-muted">Étape {number}</span>
                <span className="font-semibold">{name}</span>
              </>
            );

            return (
              <li
                className={`flex flex-col gap-2 rounded-md border border-l-4 bg-surface p-4 ${focused === number ? 'border-foreground' : 'border-line'}`}
                key={number}
                style={{ borderLeftColor: color }}
              >
                <h3 className="break-words">
                  {geometries.length > 0 ? (
                    <button
                      aria-pressed={focused === number}
                      className="flex w-full cursor-pointer flex-col rounded-sm text-left outline-offset-2 outline-accent hover:underline focus-visible:outline-2"
                      onClick={() => toggleStage(number)}
                      title="Voir sur la carte"
                      type="button"
                    >
                      {heading}
                    </button>
                  ) : (
                    <span className="flex flex-col">{heading}</span>
                  )}
                </h3>
                {summary && <p className="text-sm text-muted">{summary}</p>}
                {description && <p className="break-words whitespace-pre-line">{description}</p>}
                {photoIds.length > 0 && (
                  <PublicPhotoGallery
                    className="overflow-x-auto"
                    label={`Photos : étape ${number}`}
                    photoIds={photoIds}
                    userId={userId}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
