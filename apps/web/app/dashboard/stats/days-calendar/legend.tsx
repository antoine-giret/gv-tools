import { distanceShades } from './calendar';

export function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
      <div className="flex items-center gap-1.5">
        <span>0 km</span>
        {distanceShades.map((shade) => (
          <span aria-hidden="true" className={`size-4 rounded-sm ${shade}`} key={shade} />
        ))}
        <span>30 km et plus</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="size-4 rounded-sm bg-subtle ring-3 ring-inset ring-record"
        />
        <span>Plus longue sortie</span>
      </div>
    </div>
  );
}
