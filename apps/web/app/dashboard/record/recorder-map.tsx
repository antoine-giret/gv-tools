import {
  AttributionControl,
  GeoJSONSource,
  GeolocateControl,
  Map as MaplibreMap,
} from 'maplibre-gl';
import { useTheme } from 'next-themes';
import { useEffect, useRef, useState } from 'react';

import type { TTracePoint } from '../../utils/trace-points';

const SOURCE = 'recording';
// Keeps the position above the panel with the buttons
const PANEL_HEIGHT = 180;

export function RecorderMap({ segments }: { segments: TTracePoint[][] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MaplibreMap | null>(null);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';

  // The basemap follows the theme: the map is created again when it changes
  useEffect(() => {
    if (!containerRef.current) return;

    const newMap = new MaplibreMap({
      container: containerRef.current,
      style: `https://basemaps.cartocdn.com/gl/${dark ? 'dark-matter' : 'positron'}-gl-style/style.json`,
      bounds: [-4.8146088, 42.3333482, 8.172476, 51.074681],
      attributionControl: false,
      locale: {
        'GeolocateControl.FindMyLocation': 'Suivre ma position',
        'GeolocateControl.LocationNotAvailable': 'Position indisponible',
      },
    });
    // Shows the position and follows it until the map is moved by hand
    const geolocate = new GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      fitBoundsOptions: { maxZoom: 16 },
      trackUserLocation: true,
    });
    newMap.addControl(new AttributionControl({ compact: true }), 'top-left');
    newMap.addControl(geolocate, 'top-right');
    newMap.setPadding({ top: 0, right: 0, bottom: PANEL_HEIGHT, left: 0 });

    newMap.on('load', () => {
      newMap.addSource(SOURCE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      newMap.addLayer({
        id: SOURCE,
        type: 'line',
        source: SOURCE,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#10b981', 'line-width': 5 },
      });
      geolocate.trigger();
      setMap(newMap);
    });

    return () => {
      newMap.remove();
      setMap(null);
    };
  }, [dark]);

  useEffect(() => {
    map?.getSource<GeoJSONSource>(SOURCE)?.setData({
      type: 'Feature',
      geometry: {
        type: 'MultiLineString',
        coordinates: segments.map((segment) =>
          segment.map(([lng, lat]) => [lng as number, lat as number]),
        ),
      },
      properties: {},
    });
  }, [map, segments]);

  return (
    // MapLibre sets the position of its own container
    <div className="absolute inset-0">
      <div
        aria-label="Carte du trajet en cours"
        className="h-full"
        ref={containerRef}
        role="region"
      />
    </div>
  );
}
