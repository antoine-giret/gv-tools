'use client';

import { Map as MaplibreMap } from 'maplibre-gl';
import { useTheme } from 'next-themes';
import { useEffect, useRef } from 'react';

import { getTraceEnds } from '../../../utils/geometry';
import { getBounds } from '../../../utils/map';
import { addMapControls, pageMapOptions } from '../../../utils/map-gestures';

export function TraceMap({
  className = 'h-48',
  color = '#10b981',
  fullscreen = false,
  geometry,
  interactive = true,
}: {
  className?: string;
  color?: string;
  fullscreen?: boolean;
  // Several lines for a trip
  geometry: GeoJSON.LineString | GeoJSON.MultiLineString;
  interactive?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';

  useEffect(() => {
    if (!containerRef.current) return;

    const data: GeoJSON.FeatureCollection<typeof geometry> = {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', geometry, properties: {} }],
    };
    const map = new MaplibreMap({
      container: containerRef.current,
      style: `https://basemaps.cartocdn.com/gl/${dark ? 'dark-matter' : 'positron'}-gl-style/style.json`,
      bounds: getBounds(data) ?? undefined,
      // The attribution bar covers the bottom of the map
      fitBoundsOptions: { padding: { top: 24, right: 24, bottom: 48, left: 24 } },
      attributionControl: { compact: true },
      ...pageMapOptions,
      interactive,
    });
    if (interactive) addMapControls(map, { fullscreen });

    map.on('load', () => {
      map.addSource('trace', { type: 'geojson', data });
      map.addLayer({
        id: 'trace',
        type: 'line',
        source: 'trace',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': color, 'line-width': 4 },
      });

      const ends = getTraceEnds(
        geometry.type === 'LineString'
          ? geometry
          : { type: 'LineString', coordinates: geometry.coordinates.flat() },
      );
      if (!ends) return;
      // The start comes last, to be drawn above the end
      const dots = [
        ...(ends.end ? [{ color: '#b91c1c', coordinates: ends.end }] : []),
        { color: '#10b981', coordinates: ends.start },
      ];
      map.addSource('ends', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: dots.map(({ color, coordinates }) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates },
            properties: { color },
          })),
        },
      });
      map.addLayer({
        id: 'ends',
        type: 'circle',
        source: 'ends',
        paint: {
          'circle-color': ['get', 'color'],
          'circle-radius': 5,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
        },
      });
    });

    return () => map.remove();
  }, [geometry, color, dark, fullscreen, interactive]);

  return (
    <div
      aria-label="Carte du trajet"
      className={`w-full rounded-md ${className}`}
      ref={containerRef}
      role="group"
    />
  );
}
