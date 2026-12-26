import { layers, TLayer } from './types';

const swatches: { [key in TLayer]: string } = {
  traces: 'h-1.5 w-6 rounded-full bg-accent-fill',
  tiles: 'size-4 rounded-sm bg-accent-fill/60',
};

export function Legend({
  layersLabels,
  selectedLayers,
  showNewZones,
  toggleLayer,
}: {
  layersLabels: { [key in TLayer]: string };
  selectedLayers: TLayer[];
  showNewZones: boolean;
  toggleLayer: (layer: TLayer) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
      <div aria-label="Calques affichés" className="flex flex-wrap gap-2" role="group">
        {layers.map((key) => {
          const active = selectedLayers.includes(key);

          return (
            <button
              aria-pressed={active}
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-4 outline-offset-2 outline-accent focus-visible:outline-2 ${active ? 'border-accent bg-surface font-semibold' : 'border-line text-muted hover:bg-subtle'}`}
              key={key}
              onClick={() => toggleLayer(key)}
              type="button"
            >
              <span
                aria-hidden="true"
                className={`shrink-0 ${swatches[key]} ${active ? '' : 'opacity-40'}`}
              />
              {layersLabels[key]}
            </button>
          );
        })}
      </div>
      {selectedLayers.includes('tiles') && (
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="size-4 shrink-0 rounded-sm bg-record/70" />
            Mon plus grand hexagone
          </span>
          {showNewZones && (
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-4 shrink-0 rounded-sm border-2 border-foreground bg-accent-fill/60"
              />
              Nouvelles zones
            </span>
          )}
        </div>
      )}
    </div>
  );
}
