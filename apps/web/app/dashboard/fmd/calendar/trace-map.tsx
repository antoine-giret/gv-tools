'use client';

import { Map as MaplibreMap } from 'maplibre-gl';
import { useTheme } from 'next-themes';
import { useEffect, useRef } from 'react';

import { getBounds } from '../../../utils/map';
import { addMapControls, pageMapOptions } from '../../../utils/map-gestures';

export function TraceMap({
  className = 'h-48',
  fullscreen = false,
  geometry,
}: {
  className?: string;
  fullscreen?: boolean;
  geometry: GeoJSON.LineString;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';

  useEffect(() => {
    if (!containerRef.current) return;

    const data: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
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
    });
    addMapControls(map, { fullscreen });

    map.on('load', () => {
      map.addSource('trace', { type: 'geojson', data });
      map.addLayer({
        id: 'trace',
        type: 'line',
        source: 'trace',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#10b981', 'line-width': 4 },
      });
    });

    return () => map.remove();
  }, [geometry, dark, fullscreen]);

  return (
    <div
      aria-label="Carte du trajet"
      className={`w-full rounded-md ${className}`}
      ref={containerRef}
      role="group"
    />
  );
}
