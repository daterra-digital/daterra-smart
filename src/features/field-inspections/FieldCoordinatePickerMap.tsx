// src/features/field-inspections/FieldCoordinatePickerMap.tsx
// Mini-mapa OpenFreeMap para seleção direta de coordenadas (clique) no modal de Nova Vistoria

import React, { useEffect, useRef } from 'react';
import {
  FALLBACK_OFFLINE_STYLE,
  OPENFREEMAP_STYLE_URL,
  loadMapLibreWithWorker
} from './field-inspection-geo.helper.ts';
import type { ResolvedMapCenter } from './field-inspection-region.helper.ts';

export interface FieldCoordinatePickerMapProps {
  readonly initialCenter: ResolvedMapCenter;
  readonly selectedLat: number | null;
  readonly selectedLon: number | null;
  readonly onPick: (latitude: number, longitude: number) => void;
}

export const FieldCoordinatePickerMap: React.FC<FieldCoordinatePickerMapProps> = ({
  initialCenter,
  selectedLat,
  selectedLon,
  onPick
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;
    let mapInstance: { remove: () => void } | null = null;

    const init = async () => {
      const maplibregl = await loadMapLibreWithWorker();
      if (cancelled || !containerRef.current) return;

      const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const centerLon = selectedLon ?? initialCenter.longitude;
      const centerLat = selectedLat ?? initialCenter.latitude;
      const zoom = selectedLat != null && selectedLon != null ? 15 : initialCenter.zoom;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: isOffline ? FALLBACK_OFFLINE_STYLE : OPENFREEMAP_STYLE_URL,
        center: [centerLon, centerLat],
        zoom
      });
      mapInstance = map;
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
      map.getCanvas().style.cursor = 'crosshair';

      let marker: InstanceType<typeof maplibregl.Marker> | null = null;
      const placeMarker = (lng: number, lat: number) => {
        if (!marker) {
          marker = new maplibregl.Marker({ color: '#114037' }).setLngLat([lng, lat]).addTo(map);
        } else {
          marker.setLngLat([lng, lat]);
        }
      };

      if (selectedLat != null && selectedLon != null) {
        placeMarker(selectedLon, selectedLat);
      }

      map.on('load', () => { if (!cancelled) map.resize(); });
      requestAnimationFrame(() => { if (!cancelled) map.resize(); });

      map.on('click', (evt: { lngLat: { lng: number; lat: number } }) => {
        const { lng, lat } = evt.lngLat;
        placeMarker(lng, lat);
        onPickRef.current(lat, lng);
      });
    };

    void init();

    return () => {
      cancelled = true;
      if (mapInstance) mapInstance.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCenter.latitude, initialCenter.longitude, initialCenter.zoom]);

  return (
    <div className="rounded-xl overflow-hidden border border-slate-300 bg-slate-100">
      <div className="px-2.5 py-1 bg-emerald-50 border-b border-emerald-200 text-[11px] font-bold text-[#114037]">
        Toque no mapa para definir a localização exata da vistoria
      </div>
      <div ref={containerRef} className="w-full h-52 relative z-0" aria-label="Selecionar coordenadas no mapa" />
    </div>
  );
};
