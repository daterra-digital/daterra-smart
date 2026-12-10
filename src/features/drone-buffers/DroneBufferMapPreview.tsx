// src/features/drone-buffers/DroneBufferMapPreview.tsx
// Pré-visualização interativa OpenFreeMap (maplibre-gl) da parcela, área útil UAV e zona tampão

import React, { useEffect, useRef, useState } from 'react';
import type { Map as MapLibreMap, GeoJSONSource } from 'maplibre-gl';
import { FALLBACK_OFFLINE_STYLE, loadMapLibreWithWorker, OPENFREEMAP_STYLE_URL } from '../field-inspections/field-inspection-geo.helper.ts';
import type { DroneBufferResult } from './drone-buffer-geometry.service.ts';

interface DroneBufferMapPreviewProps {
  result: DroneBufferResult | null;
  initialCenter: { longitude: number; latitude: number; zoom: number; label: string };
}

function toPolygonFeatureCollection(ring: ReadonlyArray<readonly [number, number]> | null): GeoJSON.FeatureCollection<GeoJSON.Polygon> {
  if (!ring || ring.length < 4) return { type: 'FeatureCollection', features: [] };
  const mutableRing: Array<[number, number]> = ring.map(([lon, lat]) => [lon, lat]);
  return {
    type: 'FeatureCollection',
    features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [mutableRing] } }]
  };
}

export const DroneBufferMapPreview: React.FC<DroneBufferMapPreviewProps> = ({ result, initialCenter }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    let mapInstance: MapLibreMap | null = null;

    const init = async () => {
      try {
        const maplibregl = await loadMapLibreWithWorker();
        if (disposed || !containerRef.current) return;

        const map = new maplibregl.Map({
          container: containerRef.current,
          style: navigator.onLine ? OPENFREEMAP_STYLE_URL : FALLBACK_OFFLINE_STYLE,
          center: [initialCenter.longitude, initialCenter.latitude],
          zoom: initialCenter.zoom,
          attributionControl: { compact: true }
        });
        mapInstance = map;
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

        map.on('error', (ev) => {
          const msg = ev?.error?.message || 'Sem ligação aos tiles do mapa.';
          setMapError(`Modo offline/mapa: ${msg}`);
        });

        map.on('load', () => {
          if (disposed) return;
          map.resize();
          map.addSource('drone-outer', { type: 'geojson', data: toPolygonFeatureCollection(null) });
          map.addLayer({ id: 'drone-outer-fill', type: 'fill', source: 'drone-outer', paint: { 'fill-color': '#F59E0B', 'fill-opacity': 0.2 } });
          map.addLayer({ id: 'drone-outer-line', type: 'line', source: 'drone-outer', paint: { 'line-color': '#DC2626', 'line-width': 2, 'line-dasharray': [4, 2] } });

          map.addSource('drone-parcel', { type: 'geojson', data: toPolygonFeatureCollection(null) });
          map.addLayer({ id: 'drone-parcel-line', type: 'line', source: 'drone-parcel', paint: { 'line-color': '#114037', 'line-width': 2.5 } });

          map.addSource('drone-uav', { type: 'geojson', data: toPolygonFeatureCollection(null) });
          map.addLayer({ id: 'drone-uav-fill', type: 'fill', source: 'drone-uav', paint: { 'fill-color': '#3CA64C', 'fill-opacity': 0.35 } });
          map.addLayer({ id: 'drone-uav-line', type: 'line', source: 'drone-uav', paint: { 'line-color': '#15803D', 'line-width': 2.5 } });

          setMapReady(true);
        });
      } catch (err) {
        setMapError(err instanceof Error ? err.message : 'Erro ao inicializar o mapa OpenFreeMap.');
      }
    };

    void init();
    return () => {
      disposed = true;
      setMapReady(false);
      if (mapInstance) {
        mapInstance.remove();
        mapInstance = null;
      }
      mapRef.current = null;
    };
  }, [initialCenter.latitude, initialCenter.longitude, initialCenter.zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const outerSrc = map.getSource('drone-outer') as GeoJSONSource | undefined;
    const parcelSrc = map.getSource('drone-parcel') as GeoJSONSource | undefined;
    const uavSrc = map.getSource('drone-uav') as GeoJSONSource | undefined;

    outerSrc?.setData(toPolygonFeatureCollection(result?.outerBufferWgs84 ?? null));
    parcelSrc?.setData(toPolygonFeatureCollection(result?.parcelWgs84 ?? null));
    uavSrc?.setData(toPolygonFeatureCollection(result?.uavUsefulWgs84 ?? null));

    const boundsRing = result?.outerBufferWgs84 ?? result?.parcelWgs84;
    if (boundsRing && boundsRing.length >= 3) {
      let minLon = Infinity; let minLat = Infinity; let maxLon = -Infinity; let maxLat = -Infinity;
      for (const [lon, lat] of boundsRing) {
        if (lon < minLon) minLon = lon;
        if (lat < minLat) minLat = lat;
        if (lon > maxLon) maxLon = lon;
        if (lat > maxLat) maxLat = lat;
      }
      if (Number.isFinite(minLon)) {
        map.fitBounds([[minLon, minLat], [maxLon, maxLat]], { padding: 48, maxZoom: 18, duration: 400 });
      }
    }
  }, [result, mapReady]);

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs border-2 border-[#114037] bg-white inline-block" />Parcela</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs border border-emerald-700 bg-[#3CA64C]/40 inline-block" />Área Útil UAV (-recuo)</span>
          <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded-xs border border-dashed border-red-600 bg-amber-400/30 inline-block" />Zona Tampão (+faixa)</span>
        </div>
        <span className="text-slate-500">Região: {initialCenter.label}</span>
      </div>
      {mapError && <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">{mapError}</div>}
      <div ref={containerRef} className="w-full h-[360px] sm:h-[420px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100" />
    </div>
  );
};
