import { distanceShades, exportedDistanceShades } from './calendar';

export function Legend({ exported }: { exported?: boolean }) {
  const swatch = `${exported ? 'size-[36px] rounded-[6px]' : 'size-4 rounded-sm'}`;

  return (
    <div
      className={`flex flex-wrap items-center text-muted ${exported ? 'gap-x-[56px] gap-y-[20px] text-[30px]' : 'gap-x-6 gap-y-2 text-sm'}`}
    >
      <div className={`flex items-center ${exported ? 'gap-[12px]' : 'gap-1.5'}`}>
        <span>0 km</span>
        {(exported ? exportedDistanceShades : distanceShades).map((shade) => (
          <span aria-hidden="true" className={`${swatch} ${shade}`} key={shade} />
        ))}
        <span>30 km et plus</span>
      </div>
      {!exported && (
        <div className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={`${swatch} bg-subtle ring-3 ring-inset ring-record`}
          />
          <span>Plus longue sortie</span>
        </div>
      )}
    </div>
  );
}
