'use client';

import { GeoJSONSource, LngLatBounds, Map as MaplibreMap, PaddingOptions } from 'maplibre-gl';
import { useTheme } from 'next-themes';
import { forwardRef, Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';

import { getBounds } from '../../utils/map';
import { addMapControls, pageMapOptions } from '../../utils/map-gestures';

import { TLayer } from './types';

const tracesSourceId = 'traces';
const tracesLayerId = 'traces';
const tilesSourceId = 'tiles';
const tilesLayerId = 'tiles';
const newTilesLayerId = 'new-tiles';

const tileColors = { explored: '#10b981', largestArea: '#f2c230' };

export type TMapRef = {
  getBounds: () => LngLatBounds | undefined;
};

function MapRender(
  {
    exported,
    mapId,
    initialBounds,
    padding,
    tracesCollection,
    h3Collection,
    selectedLayers,
    setReady,
  }: {
    exported?: boolean;
    h3Collection: GeoJSON.FeatureCollection<GeoJSON.Polygon> | undefined;
    initialBounds?: LngLatBounds;
    mapId: string;
    padding?: number | PaddingOptions;
    selectedLayers: TLayer[];
    setReady?: (ready: boolean) => void;
    tracesCollection: GeoJSON.FeatureCollection<GeoJSON.LineString> | undefined;
  },
  ref: Ref<TMapRef>,
) {
  const [mapInitialized, setMapInitialized] = useState(false);
  const mapRef = useRef<MaplibreMap>(null);
  const { resolvedTheme } = useTheme();
  // The export keeps a dark frame around the map
  const dark = exported || resolvedTheme === 'dark';

  useImperativeHandle(ref, () => ({ getBounds: () => mapRef.current?.getBounds() }));

  useEffect(() => {
    function initMap() {
      if (!mapRef.current) {
        mapRef.current = new MaplibreMap({
          container: mapId,
          style: `https://basemaps.cartocdn.com/gl/${dark ? 'dark-matter' : 'positron'}-gl-style/style.json`,
          bounds: initialBounds ?? [-4.8146088, 42.3333482, 8.172476, 51.074681],
          fitBoundsOptions: { padding: padding ?? 50 },
          canvasContextAttributes: {
            preserveDrawingBuffer: exported,
          },
          ...(!exported && pageMapOptions),
        });
        if (!exported) addMapControls(mapRef.current, { fullscreen: true });
      }
    }

    function initSources() {
      if (!mapRef.current) return;

      if (!mapRef.current.getSource(tracesSourceId)) {
        mapRef.current.addSource(tracesSourceId, {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
      }

      if (!mapRef.current.getSource(tilesSourceId)) {
        mapRef.current.addSource(tilesSourceId, {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
      }
    }

    function initLayers() {
      if (!mapRef.current) return;

      mapRef.current.addLayer(
        {
          id: tilesLayerId,
          type: 'fill',
          source: tilesSourceId,
          layout: {
            visibility: selectedLayers.includes('tiles') ? 'visible' : 'none',
          },
          paint: {
            'fill-color': [
              'case',
              ['boolean', ['get', 'isInLargestArea'], false],
              tileColors.largestArea,
              tileColors.explored,
            ],
            'fill-opacity': 0.5,
          },
        },
        'waterway_label',
      );

      // Fill layers have no outline width, so new tiles get their own line layer, in the ink color so they stand out by shape and not by hue alone
      mapRef.current.addLayer(
        {
          id: newTilesLayerId,
          type: 'line',
          source: tilesSourceId,
          filter: ['boolean', ['get', 'isNew'], false],
          layout: {
            visibility: selectedLayers.includes('tiles') ? 'visible' : 'none',
            'line-join': 'round',
          },
          paint: {
            'line-color': dark ? '#e4eae6' : '#1e2622',
            'line-width': 2,
          },
        },
        'waterway_label',
      );

      mapRef.current.addLayer(
        {
          id: tracesLayerId,
          type: 'line',
          source: tracesSourceId,
          layout: {
            visibility: selectedLayers.includes('traces') ? 'visible' : 'none',
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': tileColors.explored,
            'line-opacity': 0.6,
            'line-width': 5,
          },
        },
        tilesLayerId,
      );
    }

    function handleLoad() {
      initSources();
      initLayers();
      setMapInitialized(true);
    }

    initMap();
    mapRef.current?.on('load', handleLoad);

    return () => {
      mapRef.current?.off('load', handleLoad);
      mapRef.current?.remove();
      mapRef.current = null;
      setMapInitialized(false);
    };
    // The basemap follows the theme: the map is created again when it changes
  }, [dark]);

  useEffect(() => {
    async function updateSource(
      collection: GeoJSON.FeatureCollection<GeoJSON.LineString>,
      h3Collection: GeoJSON.FeatureCollection<GeoJSON.Polygon>,
    ) {
      const tracesSource = mapRef.current?.getSource(tracesSourceId);
      if (tracesSource && tracesSource instanceof GeoJSONSource) {
        await tracesSource.setData(collection, true);
      }

      const tilesSource = mapRef.current?.getSource(tilesSourceId);
      if (tilesSource && tilesSource instanceof GeoJSONSource) {
        await tilesSource.setData(h3Collection, true);
      }

      if (!initialBounds) {
        const bounds = getBounds(collection) ?? getBounds(h3Collection);
        if (bounds)
          mapRef.current?.fitBounds(bounds, {
            padding: 50,
            animate: exported ? false : true,
            maxDuration: 1000,
          });
      }

      mapRef.current?.once('idle', () => setReady?.(true));
    }

    if (mapInitialized && tracesCollection)
      updateSource(tracesCollection, h3Collection ?? { type: 'FeatureCollection', features: [] });

    return () => {
      const tracesSource = mapRef.current?.getSource(tracesSourceId);
      if (tracesSource && tracesSource instanceof GeoJSONSource) {
        tracesSource.setData({ type: 'FeatureCollection', features: [] });
      }

      const tilesSource = mapRef.current?.getSource(tilesSourceId);
      if (tilesSource && tilesSource instanceof GeoJSONSource) {
        tilesSource.setData({ type: 'FeatureCollection', features: [] });
      }
    };
  }, [mapInitialized, tracesCollection, h3Collection]);

  useEffect(() => {
    if (mapInitialized) {
      mapRef.current?.setLayoutProperty(
        tracesLayerId,
        'visibility',
        selectedLayers.includes('traces') ? 'visible' : 'none',
      );

      for (const layerId of [tilesLayerId, newTilesLayerId])
        mapRef.current?.setLayoutProperty(
          layerId,
          'visibility',
          selectedLayers.includes('tiles') ? 'visible' : 'none',
        );
    }
  }, [mapInitialized, selectedLayers]);

  return (
    <div
      className={`grow relative isolate ${exported ? '' : 'min-h-[400px] overflow-hidden rounded-md border border-line'}`}
      id={mapId}
    >
      {!exported && !tracesCollection && (
        <div className="absolute inset-0 z-100 flex items-center justify-center bg-background/70">
          <div
            className="box-border size-10 animate-spin rounded-full border-5 border-accent border-b-transparent"
            role="status"
          >
            <span className="sr-only">Chargement de la carte</span>
          </div>
        </div>
      )}
    </div>
  );
}

export const Map = forwardRef(MapRender);
