import { getSilhouette, SILHOUETTE_SIZE } from '../../utils/geometry';

export function TraceSilhouette({
  className,
  geometry,
  strokeWidth = 2,
}: {
  className: string;
  geometry: GeoJSON.LineString | null;
  // Out of SILHOUETTE_SIZE: thicker for a smaller image
  strokeWidth?: number;
}) {
  const silhouette = getSilhouette(geometry);
  const dot = { r: strokeWidth + 2, strokeWidth: strokeWidth / 2 };

  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 rounded-sm bg-subtle ${className}`}
      viewBox={`0 0 ${SILHOUETTE_SIZE} ${SILHOUETTE_SIZE}`}
    >
      {silhouette && (
        <>
          <path
            className="stroke-accent"
            d={silhouette.path}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={strokeWidth}
          />
          {silhouette.end && (
            <circle
              className="fill-red-700 stroke-subtle dark:fill-red-500"
              cx={silhouette.end[0]}
              cy={silhouette.end[1]}
              {...dot}
            />
          )}
          <circle
            className="fill-accent stroke-subtle"
            cx={silhouette.start[0]}
            cy={silhouette.start[1]}
            {...dot}
          />
        </>
      )}
    </svg>
  );
}
