import { LngLatBounds } from 'maplibre-gl';
import { Ref } from 'react';

import { formatNumber } from '../../utils/stats';
import { ExportHero, ExportLayout } from '../stats/layouts/export';
import { statsMap } from '../stats/types';

import { Map } from './map';
import { TLayer } from './types';

export function HeatmapExport({
  initialBounds,
  ref,
  periodLabel,
  distance,
  exploredZones,
  newZones,
  mapId,
  tracesCollection,
  h3Collection,
  selectedLayers,
  setReady,
}: {
  distance: number;
  exploredZones: number;
  h3Collection: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
  initialBounds: LngLatBounds | undefined;
  mapId: string;
  // undefined when the period has no previous one to compare with (allTime)
  newZones: number | undefined;
  periodLabel: string;
  ref: Ref<HTMLDivElement>;
  selectedLayers: TLayer[];
  setReady?: (ready: boolean) => void;
  tracesCollection: GeoJSON.FeatureCollection<GeoJSON.LineString>;
}) {
  const showTiles = selectedLayers.includes('tiles');
  const figures = showTiles
    ? [
        { label: exploredZones > 1 ? 'zones explorées' : 'zone explorée', value: exploredZones },
        ...(newZones !== undefined
          ? [{ label: newZones > 1 ? 'nouvelles zones' : 'nouvelle zone', value: newZones }]
          : []),
      ]
    : [];
  // Same keys as the legend of the map on the page
  const legend = [
    ...(selectedLayers.includes('traces')
      ? [{ label: 'Traces', swatch: 'h-[10px] w-[40px] rounded-full bg-[#00bc7d]' }]
      : []),
    ...(showTiles
      ? [
          { label: 'Zones explorées', swatch: 'size-[36px] rounded-[6px] bg-[#00bc7d]/60' },
          { label: 'Plus grand super hexa', swatch: 'size-[36px] rounded-[6px] bg-[#ec4899]/60' },
          ...(newZones
            ? [
                {
                  label: 'Nouvelles zones',
                  swatch:
                    'size-[36px] rounded-[6px] border-[5px] border-t-[#00bc7d] border-l-[#00bc7d] border-b-[#ec4899] border-r-[#ec4899]',
                },
              ]
            : []),
        ]
      : []),
  ];

  return (
    <ExportLayout period={periodLabel} ref={ref}>
      <ExportHero unit="km" value={statsMap.distance.format(distance)} />
      {figures.length > 0 && (
        <div className="mt-[56px] grid grid-cols-2 gap-x-[64px] border-t-[6px] border-foreground pt-[40px]">
          {figures.map(({ label, value }) => (
            <div className="flex flex-col gap-[8px]" key={label}>
              <span className="font-display text-[120px] font-semibold leading-none">
                {formatNumber(value)}
              </span>
              <span className="text-[40px] text-muted">{label}</span>
            </div>
          ))}
        </div>
      )}
      {/* full bleed: the map runs from edge to edge of the image */}
      <div className="relative mx-[-88px] mt-[56px] flex min-h-0 grow flex-col">
        <Map
          exported
          h3Collection={h3Collection}
          initialBounds={initialBounds}
          mapId={mapId}
          padding={60}
          selectedLayers={selectedLayers}
          setReady={setReady}
          tracesCollection={tracesCollection}
        />
      </div>
      <div className="mt-[32px] flex flex-wrap gap-x-[48px] gap-y-[16px] text-[30px] text-muted">
        {legend.map(({ label, swatch }) => (
          <div className="flex items-center gap-[12px]" key={label}>
            <span aria-hidden="true" className={`shrink-0 ${swatch}`} />
            {label}
          </div>
        ))}
      </div>
    </ExportLayout>
  );
}
