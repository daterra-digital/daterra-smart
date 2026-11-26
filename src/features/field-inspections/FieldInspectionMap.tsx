// src/features/field-inspections/FieldInspectionMap.tsx
// Mapa OpenFreeMap interativo: Visualizar, Guardar Pin e Desenhar Área (polígono + área em ha/m²)

import React, { useEffect, useRef, useState } from 'react';
import { Eye, MapPin, Pentagon, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { FIELD_INSPECTION_CATEGORY_META, type FieldInspectionRecord, type FieldMapFeatureRecord, type KmlOverlayShape } from './field-inspection.types.ts';
import { escapeXml, formatKmlDateTimePt, formatPtDecimalKml } from './field-inspection-kml.service.ts';
import { FALLBACK_OFFLINE_STYLE, OPENFREEMAP_STYLE_URL, computePolygonAreaHectares, formatAreaPt, loadMapLibreWithWorker } from './field-inspection-geo.helper.ts';
import type { ResolvedMapCenter } from './field-inspection-region.helper.ts';

export type MapInteractionMode = 'view' | 'pin' | 'area';

export interface FieldInspectionMapProps {
  readonly records: readonly FieldInspectionRecord[]; readonly savedFeatures: readonly FieldMapFeatureRecord[];
  readonly kmlShapes: readonly KmlOverlayShape[]; readonly initialCenter: ResolvedMapCenter; readonly canEdit: boolean;
  readonly onSavePin: (name: string, latitude: number, longitude: number) => Promise<void>;
  readonly onSaveArea: (name: string, coordinates: Array<[number, number]>, areaHectares: number) => Promise<void>;
  readonly onStartInspectionAt: (latitude: number, longitude: number) => void;
}

export const FieldInspectionMap: React.FC<FieldInspectionMapProps> = ({
  records, savedFeatures, kmlShapes, initialCenter, canEdit, onSavePin, onSaveArea, onStartInspectionAt
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const draftMarkerRef = useRef<any>(null);
  const maplibreglRef = useRef<any>(null);
  const [mode, setMode] = useState<MapInteractionMode>('view');
  const modeRef = useRef<MapInteractionMode>('view');
  modeRef.current = mode;
  const [draftPin, setDraftPin] = useState<{ lat: number; lon: number } | null>(null);
  const [draftVertices, setDraftVertices] = useState<Array<[number, number]>>([]);
  const [featureName, setFeatureName] = useState('');
  const [mapDiagnostic, setMapDiagnostic] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    let cancelled = false;
    const createdUrls: string[] = [];

    const initMap = async () => {
      try {
        const maplibregl = await loadMapLibreWithWorker();
        if (cancelled || !containerRef.current) return;
        maplibreglRef.current = maplibregl;
        const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
        setMapDiagnostic(isOffline ? 'Modo offline: pins e KML ativos sem mosaicos remotos.' : null);
        const map = new maplibregl.Map({
          container: containerRef.current, style: isOffline ? FALLBACK_OFFLINE_STYLE : OPENFREEMAP_STYLE_URL,
          center: [initialCenter.longitude, initialCenter.latitude], zoom: initialCenter.zoom
        });
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl(), 'top-right');
        map.on('load', () => { if (!cancelled) map.resize(); });
        requestAnimationFrame(() => { if (!cancelled) map.resize(); });
        map.on('error', (evt: { error?: { message?: string } }) => {
          if (!cancelled) setMapDiagnostic(evt?.error?.message ? `Aviso OpenFreeMap: ${evt.error.message.slice(0, 110)}` : 'Mosaicos OpenFreeMap indisponíveis.');
        });

        const bounds = new maplibregl.LngLatBounds();
        let hasBounds = false;
        for (const rec of records) {
          const meta = FIELD_INSPECTION_CATEGORY_META[rec.category];
          bounds.extend([rec.longitude, rec.latitude]); hasBounds = true;
          const pin = document.createElement('button');
          pin.type = 'button'; pin.setAttribute('aria-label', rec.title);
          pin.style.cssText = `width:18px;height:18px;border-radius:9999px;background:${meta.pinHex};border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);cursor:pointer;`;
          let thumbHtml = '';
          if (rec.photoBlob) {
            const url = URL.createObjectURL(rec.photoBlob); createdUrls.push(url);
            thumbHtml = `<img src="${url}" alt="${escapeXml(rec.title)}" style="width:100%;max-height:100px;object-fit:cover;border-radius:8px;margin-bottom:5px;" />`;
          }
          const popupHtml = `<div style="min-width:180px;max-width:220px;font-family:system-ui,sans-serif;font-size:12px;color:#0f172a;">${thumbHtml}<div style="font-weight:800;color:#114037;">${escapeXml(rec.title)}</div><div style="font-size:11px;font-weight:700;color:#1d734b;">${escapeXml(meta.label)} · ${escapeXml(formatKmlDateTimePt(rec.capturedAt))}</div><div style="font-size:10px;color:#475569;">${formatPtDecimalKml(rec.latitude, 5)} N, ${formatPtDecimalKml(rec.longitude, 5)} E</div>${rec.notes ? `<div style="font-size:11px;margin-top:3px;">${escapeXml(rec.notes)}</div>` : ''}</div>`;
          new maplibregl.Marker({ element: pin }).setLngLat([rec.longitude, rec.latitude]).setPopup(new maplibregl.Popup({ offset: 14 }).setHTML(popupHtml)).addTo(map);
        }

        const overlayFeatures: any[] = [];
        for (const feat of savedFeatures) {
          if (feat.type === 'pin' && feat.latitude != null && feat.longitude != null) {
            bounds.extend([feat.longitude, feat.latitude]); hasBounds = true;
            const html = `<div style="font-family:system-ui,sans-serif;font-size:12px;"><div style="font-weight:800;color:#114037;">${escapeXml(feat.name)}</div><div style="font-size:10px;color:#475569;">Pin guardado · ${formatPtDecimalKml(feat.latitude, 5)} N, ${formatPtDecimalKml(feat.longitude, 5)} E</div></div>`;
            new maplibregl.Marker({ color: '#d97706' }).setLngLat([feat.longitude, feat.latitude]).setPopup(new maplibregl.Popup({ offset: 18 }).setHTML(html)).addTo(map);
          } else if (feat.type === 'area' && feat.coordinates && feat.coordinates.length >= 3) {
            feat.coordinates.forEach(([lon, lat]) => { bounds.extend([lon, lat]); hasBounds = true; });
            const ring = [...feat.coordinates, feat.coordinates[0]];
            overlayFeatures.push({ type: 'Feature', properties: { name: feat.name }, geometry: { type: 'Polygon', coordinates: [ring] } });
          }
        }
        for (const shape of kmlShapes) {
          const coords = shape.latLngs.map(([lat, lon]) => { bounds.extend([lon, lat]); hasBounds = true; return [lon, lat]; });
          overlayFeatures.push(shape.kind === 'polygon'
            ? { type: 'Feature', properties: { name: shape.name }, geometry: { type: 'Polygon', coordinates: [[...coords, coords[0]]] } }
            : { type: 'Feature', properties: { name: shape.name }, geometry: { type: 'LineString', coordinates: coords } });
        }

        const mountLayers = () => {
          if (cancelled || map.getSource('daterra-static-overlays')) return;
          map.addSource('daterra-static-overlays', { type: 'geojson', data: { type: 'FeatureCollection', features: overlayFeatures } });
          map.addLayer({ id: 'daterra-static-fill', type: 'fill', source: 'daterra-static-overlays', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#3CA64C', 'fill-opacity': 0.2 } });
          map.addLayer({ id: 'daterra-static-line', type: 'line', source: 'daterra-static-overlays', paint: { 'line-color': '#114037', 'line-width': 2.5 } });
          map.addSource('daterra-draft-area', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          map.addLayer({ id: 'daterra-draft-fill', type: 'fill', source: 'daterra-draft-area', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.25 } });
          map.addLayer({ id: 'daterra-draft-line', type: 'line', source: 'daterra-draft-area', paint: { 'line-color': '#b45309', 'line-width': 2.5 } });
          map.addLayer({ id: 'daterra-draft-pts', type: 'circle', source: 'daterra-draft-area', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 5, 'circle-color': '#114037', 'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff' } });
        };
        if (map.isStyleLoaded()) mountLayers(); else map.once('load', mountLayers);

        map.on('click', (evt: { lngLat: { lng: number; lat: number } }) => {
          const { lng, lat } = evt.lngLat;
          if (modeRef.current === 'pin') setDraftPin({ lat, lon: lng });
          else if (modeRef.current === 'area') setDraftVertices((prev) => [...prev, [lng, lat]]);
        });

        if (hasBounds) map.fitBounds(bounds, { padding: 48, maxZoom: 16, duration: 0 });
      } catch (err) {
        if (!cancelled) setMapDiagnostic(`Não foi possível iniciar o mapa: ${err instanceof Error ? err.message : 'erro WebGL'}`);
      }
    };

    void initMap();
    return () => {
      cancelled = true;
      for (const u of createdUrls) URL.revokeObjectURL(u);
      draftMarkerRef.current?.remove();
      draftMarkerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [records, savedFeatures, kmlShapes, initialCenter]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = mode === 'view' ? '' : 'crosshair';
    if (draftMarkerRef.current) { draftMarkerRef.current.remove(); draftMarkerRef.current = null; }
    if (draftPin && maplibreglRef.current) {
      draftMarkerRef.current = new maplibreglRef.current.Marker({ color: '#3CA64C' }).setLngLat([draftPin.lon, draftPin.lat]).addTo(map);
    }
    const src = map.getSource?.('daterra-draft-area');
    if (src) {
      const feats: any[] = draftVertices.map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } }));
      if (draftVertices.length >= 2) feats.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: draftVertices } });
      if (draftVertices.length >= 3) feats.push({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[...draftVertices, draftVertices[0]]] } });
      src.setData({ type: 'FeatureCollection', features: feats });
    }
  }, [mode, draftPin, draftVertices]);

  const draftAreaHa = computePolygonAreaHectares(draftVertices);

  return (
    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
      <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => { setMode('view'); setDraftPin(null); setDraftVertices([]); }} className={`px-2.5 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer border ${mode === 'view' ? 'bg-[#114037] text-white border-[#114037]' : 'bg-white text-slate-700 border-slate-200'}`}><Eye className="w-3.5 h-3.5" /> Visualizar</button>
          {canEdit && (
            <>
              <button type="button" onClick={() => { setMode('pin'); setDraftVertices([]); }} className={`px-2.5 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer border ${mode === 'pin' ? 'bg-[#114037] text-white border-[#114037]' : 'bg-white text-slate-700 border-slate-200'}`}><MapPin className="w-3.5 h-3.5" /> Guardar Pin</button>
              <button type="button" onClick={() => { setMode('area'); setDraftPin(null); }} className={`px-2.5 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer border ${mode === 'area' ? 'bg-[#114037] text-white border-[#114037]' : 'bg-white text-slate-700 border-slate-200'}`}><Pentagon className="w-3.5 h-3.5" /> Desenhar Área</button>
            </>
          )}
        </div>
        <span className="text-[11px] font-semibold text-slate-600">OpenFreeMap · <strong className="text-[#114037]">{initialCenter.label}</strong></span>
      </div>

      {mode === 'pin' && (
        <div className="px-3.5 py-2 bg-emerald-50 border-b border-emerald-200 flex flex-wrap items-center gap-2 text-xs">
          {!draftPin ? (
            <span className="font-bold text-[#114037]">Clique no mapa para posicionar um Pin de localização.</span>
          ) : (
            <>
              <input type="text" value={featureName} onChange={(e) => setFeatureName(e.target.value)} placeholder="Nome do Pin (ex.: Armadilha Norte)" className="px-2.5 py-1 rounded-lg border border-emerald-300 bg-white text-xs text-slate-900 min-w-[180px]" />
              <span className="font-mono-numbers text-[11px] text-slate-700">{formatPtDecimalKml(draftPin.lat, 5)} N, {formatPtDecimalKml(draftPin.lon, 5)} E</span>
              <button type="button" onClick={async () => { await onSavePin(featureName.trim() || 'Pin de Campo', draftPin.lat, draftPin.lon); setDraftPin(null); setFeatureName(''); setMode('view'); }} className="px-3 py-1 rounded-lg bg-[#114037] text-white font-bold inline-flex items-center gap-1 cursor-pointer"><Save className="w-3.5 h-3.5" /> Guardar Pin</button>
              <button type="button" onClick={() => onStartInspectionAt(draftPin.lat, draftPin.lon)} className="px-3 py-1 rounded-lg bg-[#3CA64C] text-white font-bold inline-flex items-center gap-1 cursor-pointer"><Plus className="w-3.5 h-3.5" /> Nova Vistoria Aqui</button>
            </>
          )}
        </div>
      )}

      {mode === 'area' && (
        <div className="px-3.5 py-2 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-amber-900">{draftVertices.length === 0 ? 'Clique no mapa para marcar os vértices da área.' : `${draftVertices.length} vértices · ${formatAreaPt(draftAreaHa)}`}</span>
          {draftVertices.length > 0 && (
            <>
              <input type="text" value={featureName} onChange={(e) => setFeatureName(e.target.value)} placeholder="Nome da Área (ex.: Talhão Poente)" className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white text-xs text-slate-900 min-w-[170px]" />
              <button type="button" onClick={() => setDraftVertices((v) => v.slice(0, -1))} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"><RotateCcw className="w-3 h-3" /> Desfazer</button>
              <button type="button" onClick={() => setDraftVertices([])} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"><Trash2 className="w-3 h-3" /> Limpar</button>
              <button type="button" disabled={draftVertices.length < 3} onClick={async () => { await onSaveArea(featureName.trim() || 'Área Delimitada', draftVertices, draftAreaHa); setDraftVertices([]); setFeatureName(''); setMode('view'); }} className="px-3 py-1 rounded-lg bg-[#114037] text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"><Save className="w-3.5 h-3.5" /> Guardar Área</button>
            </>
          )}
        </div>
      )}

      {mapDiagnostic && <div className="px-3.5 py-1.5 bg-amber-50 border-b border-amber-200 text-[11px] font-bold text-amber-800">{mapDiagnostic}</div>}
      <div ref={containerRef} className="w-full h-[420px] sm:h-[480px] relative z-0" aria-label="Mapa OpenFreeMap de vistorias de campo" />
    </div>
  );
};
