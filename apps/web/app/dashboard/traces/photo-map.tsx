import { Map as MaplibreMap, Marker } from 'maplibre-gl';
import { useTheme } from 'next-themes';
import { useEffect, useEffectEvent, useRef } from 'react';

import { addMapControls, pageMapOptions } from '../../utils/map-gestures';

export function PhotoMap({ position: [lng, lat] }: { position: [number, number] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MaplibreMap>(null);
  const markerRef = useRef<Marker>(null);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === 'dark';
  const getPosition = useEffectEvent((): [number, number] => [lng, lat]);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new MaplibreMap({
      container: containerRef.current,
      style: `https://basemaps.cartocdn.com/gl/${dark ? 'dark-matter' : 'positron'}-gl-style/style.json`,
      center: getPosition(),
      zoom: 12,
      attributionControl: { compact: true },
      // The arrows change the photo
      keyboard: false,
      ...pageMapOptions,
    });
    addMapControls(map, { fullscreen: false });
    mapRef.current = map;
    markerRef.current = new Marker({ color: '#10b981' }).setLngLat(getPosition()).addTo(map);

    return () => map.remove();
  }, [dark]);

  // The map is kept from one photo to the next
  useEffect(() => {
    markerRef.current?.setLngLat([lng, lat]);
    mapRef.current?.jumpTo({ center: [lng, lat] });
  }, [lng, lat]);

  return (
    <div
      aria-label="Lieu de la photo"
      className="h-36 w-full shrink-0 md:h-full md:w-80"
      ref={containerRef}
      role="region"
    />
  );
}
