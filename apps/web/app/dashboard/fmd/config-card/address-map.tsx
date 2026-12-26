'use client';

import { Map as MaplibreMap, Marker } from 'maplibre-gl';
import { useTheme } from 'next-themes';
import { useEffect, useEffectEvent, useRef } from 'react';

import { addMapControls, pageMapOptions } from '../../../utils/map-gestures';

export type TLngLat = [number, number];

const FRANCE: TLngLat = [2.4, 46.6];

// ~10 cm
const round = (value: number) => Math.round(value * 1e6) / 1e6;

export function AddressMap({
  fallback,
  label,
  point,
  onChange,
}: {
  // Where the map opens without a point
  fallback: TLngLat | undefined;
  label: string;
  onChange: (point: TLngLat) => void;
  point: TLngLat | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MaplibreMap>(null);
  const markerRef = useRef<Marker>(null);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  const getCenter = useEffectEvent(() => point ?? fallback);
  const pick = useEffectEvent(({ lng, lat }: { lat: number; lng: number }) =>
    onChange([round(lng), round(lat)]),
  );

  useEffect(() => {
    if (!containerRef.current) return;

    const center = getCenter();
    const map = new MaplibreMap({
      container: containerRef.current,
      style: `https://basemaps.cartocdn.com/gl/${dark ? 'dark-matter' : 'positron'}-gl-style/style.json`,
      center: center ?? FRANCE,
      zoom: center ? 15 : 4,
      attributionControl: { compact: true },
      ...pageMapOptions,
    });
    addMapControls(map, { fullscreen: false });
    const marker = new Marker({ color: '#10b981', draggable: true });
    if (center) marker.setLngLat(center);

    map.on('click', ({ lngLat }) => pick(lngLat));
    marker.on('dragend', () => pick(marker.getLngLat()));
    mapRef.current = map;
    markerRef.current = marker;

    return () => map.remove();
  }, [dark]);

  const [lng, lat] = point ?? [];
  useEffect(() => {
    const map = mapRef.current;
    if (!map || lng === undefined || lat === undefined) return;

    markerRef.current?.setLngLat([lng, lat]).addTo(map);
    // A search result may be anywhere, a click is already in view
    if (!map.getBounds().contains([lng, lat])) map.jumpTo({ center: [lng, lat], zoom: 15 });
  }, [lng, lat, dark]);

  return (
    <div aria-label={label} className="h-56 w-full rounded-md" ref={containerRef} role="region" />
  );
}
