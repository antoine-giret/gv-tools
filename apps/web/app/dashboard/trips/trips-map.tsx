'use client';

import { GeoJSONSource, Map as MaplibreMap } from 'maplibre-gl';
import { useTheme } from 'next-themes';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { getBounds } from '../../utils/map';
import { addMapControls, pageMapOptions } from '../../utils/map-gestures';

const ids = { lines: 'trips-lines', points: 'trips-points' };
// Pixels around a click, as a line is thin
const CLICK_MARGIN = 6;

export type TTripLines = GeoJSON.FeatureCollection<
  GeoJSON.LineString,
  { color: string; id: number }
>;

// The lines sharing an id are selected together
export function TripsMap({
  className,
  focusedId = null,
  label,
  lines,
  onSelect,
  showEnds = false,
}: {
  className: string;
  focusedId?: number | null;
  label: string;
  lines: TTripLines;
  onSelect: (id: number) => void;
  // A dot where each group of lines starts and ends
  showEnds?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MaplibreMap | null>(null);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  const handleSelect = useEffectEvent(onSelect);

  // The basemap follows the theme: the map is created again when it changes
  useEffect(() => {
    if (!containerRef.current) return;

    const newMap = new MaplibreMap({
      container: containerRef.current,
      style: `https://basemaps.cartocdn.com/gl/${dark ? 'dark-matter' : 'positron'}-gl-style/style.json`,
      bounds: [-4.8146088, 42.3333482, 8.172476, 51.074681],
      attributionControl: { compact: true },
      ...pageMapOptions,
    });
    addMapControls(newMap, { fullscreen: true });

    newMap.on('load', () => {
      const data: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
      newMap.addSource(ids.lines, { type: 'geojson', data });
      newMap.addSource(ids.points, { type: 'geojson', data });
      newMap.addLayer({
        id: ids.lines,
        type: 'line',
        source: ids.lines,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': 4 },
      });
      newMap.addLayer({
        id: ids.points,
        type: 'circle',
        source: ids.points,
        paint: {
          'circle-color': '#ffffff',
          'circle-radius': 5,
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': 3,
        },
      });
      setMap(newMap);
    });
    newMap.on('click', ({ point: { x, y } }) => {
      if (!newMap.getLayer(ids.lines)) return;
      const [feature] = newMap.queryRenderedFeatures(
        [
          [x - CLICK_MARGIN, y - CLICK_MARGIN],
          [x + CLICK_MARGIN, y + CLICK_MARGIN],
        ],
        { layers: [ids.lines] },
      );
      if (feature) handleSelect(feature.properties.id as number);
    });
    newMap.on('mouseenter', ids.lines, () => (newMap.getCanvas().style.cursor = 'pointer'));
    newMap.on('mouseleave', ids.lines, () => (newMap.getCanvas().style.cursor = ''));

    return () => {
      newMap.remove();
      setMap(null);
    };
  }, [dark]);

  useEffect(() => {
    map?.getSource<GeoJSONSource>(ids.lines)?.setData(lines);
    map
      ?.getSource<GeoJSONSource>(ids.points)
      ?.setData({ type: 'FeatureCollection', features: showEnds ? getEnds(lines) : [] });
  }, [map, lines, showEnds]);

  useEffect(() => {
    if (!map) return;

    const focused = lines.features.filter(({ properties }) => properties.id === focusedId);
    const opacity = focused.length > 0 ? ['case', ['==', ['get', 'id'], focusedId], 1, 0.3] : 1;
    map.setPaintProperty(ids.lines, 'line-opacity', opacity);
    map.setPaintProperty(ids.points, 'circle-opacity', opacity);
    map.setPaintProperty(ids.points, 'circle-stroke-opacity', opacity);

    const bounds = getBounds({ ...lines, features: focused.length > 0 ? focused : lines.features });
    // The attribution bar covers the bottom of the map
    if (bounds)
      map.fitBounds(bounds, {
        padding: { top: 32, right: 32, bottom: 48, left: 32 },
        maxDuration: 1000,
      });
  }, [map, lines, focusedId]);

  return (
    <div
      aria-label={label}
      className={`overflow-hidden rounded-md border border-line ${className}`}
      ref={containerRef}
      role="region"
    />
  );
}

function getEnds({ features }: TTripLines): GeoJSON.Feature<GeoJSON.Point>[] {
  return features.flatMap(({ geometry: { coordinates }, properties }, index) => {
    const ends = [];
    if (features[index - 1]?.properties.id !== properties.id) ends.push(coordinates[0]);
    if (features[index + 1]?.properties.id !== properties.id) ends.push(coordinates.at(-1));

    return ends
      .filter((point) => !!point)
      .map((point) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: point },
        properties,
      }));
  });
}
