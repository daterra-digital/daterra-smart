// src/features/drone-buffers/DroneBuffersView.tsx
// Limites Operacionais (EPSG:3763) — Propagação automática do Perfil Cultura + Modo Rápido Sem Perfil (<= 195 LOC)

import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, CheckCircle2, ChevronLeft, Download, FileArchive, FileCheck2, FileJson, Map as MapIcon, Upload } from 'lucide-react';
import { db } from '../../db/db.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useSubscriptionGate } from '../../hooks/useSubscriptionGate.ts';
import { FeatureGateBadge } from '../../components/gating/FeatureGateBadge.tsx';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown.tsx';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData.ts';
import { isValidOwnerId } from '../perfis/services/profileOwnership.ts';
import { loadScopedWeatherCultures } from '../weather/utils/weatherProfileLoader.ts';
import { parseKmlOrGeoJsonBoundary, parseParcelBoundaryRing } from '../perfis/services/parcel-boundary.helper.ts';
import type { FieldMapFeatureRecord } from '../field-inspections/field-inspection.types.ts';
import { resolveFieldMapInitialCenter } from '../field-inspections/field-inspection-region.helper.ts';
import { computeDroneBuffers } from './drone-buffer-geometry.service.ts';
import { downloadDroneBuffersGeoJson, downloadDroneBuffersKml, downloadDroneBuffersShpZip } from './drone-buffer-export.service.ts';
import { DroneBufferMapPreview } from './DroneBufferMapPreview.tsx';

const QUICK_BUFFERS_M = [5, 10, 15, 20, 30, 50] as const;
const formatHaPt = (ha: number): string => `${ha.toFixed(2).replace('.', ',')} ha`;

export const DroneBuffersView: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { canAccess } = useSubscriptionGate();
  const uid = user?.id || user?.uid || '';
  const ownerKeys = useMemo(() => Array.from(new Set([user?.id, user?.uid].filter((v): v is string => isValidOwnerId(v)))), [user?.id, user?.uid]);
  const canExportBuffers = canAccess('uavFullProfilesAndBufferExport');

  const cultures = useLiveQuery(() => loadScopedWeatherCultures(uid, ownerKeys), [uid, ownerKeys]) ?? [];
  const savedAreas = useLiveQuery<FieldMapFeatureRecord[]>(
    async () => (uid ? (await db.field_map_features.where('uid').equals(uid).toArray()).filter((f) => f.type === 'area' && (f.coordinates?.length ?? 0) >= 3) : []),
    [uid]
  ) ?? [];

  const [selectedSourceId, setSelectedSourceId] = useState<string>('quick_mode');
  const [importedPolygon, setImportedPolygon] = useState<{ name: string; coordinates: Array<[number, number]> } | null>(null);
  const [bufferMeters, setBufferMeters] = useState<number>(15);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sourceOptions = useMemo<CatalogSelectOption[]>(() => [
    { id: 'quick_mode', label: 'Modo Rápido (Sem Perfil — Importar KML/GeoJSON)' },
    ...cultures.filter((c) => parseParcelBoundaryRing(c.boundaryGeoJson).length >= 3).map((c) => ({
      id: `culture:${c.id}`,
      label: `Perfil Cultura: ${c.name}${c.area_ha ? ` · ${formatHaPt(c.area_ha)}` : ''}`
    })),
    ...savedAreas.map((a) => ({ id: `area:${a.id}`, label: `Área Mapa: ${a.name} · ${formatHaPt(a.areaHectares ?? 0)}` }))
  ], [cultures, savedAreas]);

  const selectedCulture = useMemo(() => {
    if (!selectedSourceId.startsWith('culture:')) return null;
    const idStr = selectedSourceId.slice('culture:'.length);
    return cultures.find((c) => String(c.id) === idStr) ?? null;
  }, [cultures, selectedSourceId]);

  const activeParcel = useMemo(() => {
    if (importedPolygon) return importedPolygon;
    if (selectedCulture) {
      const ring = parseParcelBoundaryRing(selectedCulture.boundaryGeoJson);
      if (ring.length >= 3) return { name: selectedCulture.name, coordinates: ring };
    }
    if (selectedSourceId.startsWith('area:')) {
      const idStr = selectedSourceId.slice('area:'.length);
      const match = savedAreas.find((a) => String(a.id) === idStr);
      if (match?.coordinates) return { name: match.name, coordinates: match.coordinates };
    }
    return null;
  }, [importedPolygon, selectedCulture, selectedSourceId, savedAreas]);

  const bufferResult = useMemo(
    () => (activeParcel ? computeDroneBuffers(activeParcel.coordinates, bufferMeters, activeParcel.name) : null),
    [activeParcel, bufferMeters]
  );

  const initialMapCenter = useMemo(() => {
    const ext = profile as (typeof profile & { distrito?: string; concelho?: string; district?: string; municipality?: string }) | null;
    return resolveFieldMapInitialCenter({
      distrito: ext?.distrito ?? ext?.district ?? null, concelho: ext?.concelho ?? ext?.municipality ?? null,
      city: profile?.city ?? null, address: profile?.address ?? null,
      parcelLatitude: selectedCulture?.latitude ?? null, parcelLongitude: selectedCulture?.longitude ?? null,
      parcelMunicipality: selectedCulture?.municipality ?? null, parcelRegion: selectedCulture?.admin_region ?? null
    });
  }, [profile, selectedCulture]);

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const parsed = parseKmlOrGeoJsonBoundary(await file.text(), file.name);
      if (!parsed) { setImportError('O ficheiro não contém nenhum polígono KML ou GeoJSON válido.'); return; }
      setImportedPolygon({ name: parsed.name, coordinates: parsed.coordinates });
      setSelectedSourceId('quick_mode');
    } finally { e.target.value = ''; }
  };

  const kmlBtn = <button type="button" onClick={() => { if (canExportBuffers && bufferResult) downloadDroneBuffersKml(bufferResult); }} disabled={!canExportBuffers || !bufferResult} className="touch-target px-3.5 py-2 rounded-xl bg-[#3CA64C] hover:bg-[#329040] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"><Download className="w-4 h-4" /><span>KML (DJI)</span></button>;
  const geoJsonBtn = <button type="button" onClick={() => { if (canExportBuffers && bufferResult) downloadDroneBuffersGeoJson(bufferResult); }} disabled={!canExportBuffers || !bufferResult} className="touch-target px-3.5 py-2 rounded-xl border border-white/25 bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"><FileJson className="w-4 h-4" /><span>GeoJSON (3763)</span></button>;
  const shpBtn = <button type="button" onClick={() => { if (canExportBuffers && bufferResult) downloadDroneBuffersShpZip(bufferResult); }} disabled={!canExportBuffers || !bufferResult} className="touch-target px-3.5 py-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"><FileArchive className="w-4 h-4" /><span>SHP ZIP (3763)</span></button>;
  const reportsUrl = selectedCulture?.id ? `/definicoes?tab=relatorios&cropId=${selectedCulture.id}` : '/definicoes?tab=relatorios';

  return (
    <div className="w-full space-y-4 pb-8 animate-fade-in">
      <header className="bg-white p-3 sm:p-3.5 rounded-2xl md:rounded-3xl border border-slate-200/90 shadow-soft flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={() => navigate('/ferramentas')} className="p-2 sm:p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold touch-target active:scale-95 cursor-pointer shrink-0">
            <ChevronLeft className="w-4 h-4 text-[#114037]" /><span className="hidden sm:inline">Voltar às Ferramentas</span><span className="sm:hidden">Voltar</span>
          </button>
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#3CA64C] leading-none">SIG &amp; SEGURANÇA</span>
            <h1 className="text-sm sm:text-base md:text-lg font-black text-[#114037] leading-tight truncate">Limites Operacionais</h1>
          </div>
        </div>
        {canExportBuffers ? <div className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-extrabold rounded-full flex items-center gap-1.5 shrink-0"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /><span>Ferramenta Ativa</span></div> : <FeatureGateBadge feature="uavFullProfilesAndBufferExport" locked label="Limites Operacionais" />}
      </header>

      <section className="bg-[#114037] text-white rounded-3xl p-4 sm:p-5 shadow-md space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-200 block">ÁREA ÚTIL DE VOO UAV</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black font-mono-numbers">{bufferResult ? (bufferResult.uavCollapsed ? '0,00 ha' : formatHaPt(bufferResult.uavUsefulAreaHa)) : '—'}</span>
              <span className="text-xs font-bold text-emerald-200">{bufferResult ? `Parcela: ${formatHaPt(bufferResult.parcelAreaHa)}` : 'Selecione perfil ou importe KML/GeoJSON'}</span>
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3.5">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-200 block">ZONA TAMPÃO (PT-TM06 / EPSG:3763)</span>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-2xl sm:text-3xl font-black font-mono-numbers">{bufferMeters} m</span>
              <span className="text-xs font-mono-numbers font-bold text-emerald-200 shrink-0">{bufferResult ? `Envolvente: ${formatHaPt(bufferResult.outerBufferAreaHa)}` : 'Pronto offline'}</span>
            </div>
          </div>
        </div>
        <div className="pt-3 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-emerald-100/90 font-medium">Projeção métrica ETRS89 / PT-TM06 com propagação automática do Perfil Cultura e Modo Rápido.</p>
          <div className="flex flex-wrap items-center gap-2">
            {canExportBuffers ? kmlBtn : <FeatureGateBadge feature="uavFullProfilesAndBufferExport" locked label="Exportar KML (DJI)">{kmlBtn}</FeatureGateBadge>}
            {canExportBuffers ? geoJsonBtn : <FeatureGateBadge feature="uavFullProfilesAndBufferExport" locked label="Exportar GeoJSON EPSG:3763">{geoJsonBtn}</FeatureGateBadge>}
            {canExportBuffers ? shpBtn : <FeatureGateBadge feature="uavFullProfilesAndBufferExport" locked label="Exportar Shapefile ZIP">{shpBtn}</FeatureGateBadge>}
            <button type="button" onClick={() => navigate(reportsUrl)} className="touch-target px-3.5 py-2 rounded-xl border border-emerald-300/40 bg-emerald-500/20 hover:bg-emerald-500/30 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"><FileCheck2 className="w-4 h-4 text-[#3CA64C]" /><span>Relatórios &amp; Conformidade</span></button>
          </div>
        </div>
      </section>

      <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-soft space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pb-3 border-b border-slate-100">
          <div className="space-y-2">
            <SearchableRoundedDropdown label="Cultura / Parcela (Perfis) ou Modo Rápido" value={importedPolygon ? `Importado: ${importedPolygon.name}` : (sourceOptions.find((o) => o.id === selectedSourceId)?.label ?? sourceOptions[0].label)} selectedId={selectedSourceId} options={sourceOptions} placeholder="Escolher parcela ou Modo Rápido..." usePortal onSelectOption={(opt) => { setImportedPolygon(null); setSelectedSourceId(opt.id); }} />
            <div className="flex flex-wrap items-center gap-2">
              <input ref={fileInputRef} type="file" accept=".kml,.geojson,.json,application/vnd.google-earth.kml+xml,application/geo+json" className="hidden" onChange={handleFileImport} />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="touch-target px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"><Upload className="w-3.5 h-3.5 text-[#114037]" /><span>Importar KML / GeoJSON</span></button>
              <button type="button" onClick={() => navigate('/definicoes?tab=cultura')} className="touch-target px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-[#114037] inline-flex items-center gap-1.5 cursor-pointer"><MapIcon className="w-3.5 h-3.5 text-[#3CA64C]" /><span>Delimitar no Perfil Cultura</span></button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-700">Distância da Zona Tampão / Recuo UAV (metros)</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_BUFFERS_M.map((m) => (
                <button key={m} type="button" onClick={() => setBufferMeters(m)} className={`touch-target px-3 py-1.5 rounded-xl text-xs font-extrabold font-mono-numbers border cursor-pointer transition-all ${bufferMeters === m ? 'bg-[#114037] text-white border-[#114037]' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}`}>{m} m</button>
              ))}
              <input type="number" min={0} max={500} step={1} aria-label="Distância da zona tampão em metros" value={bufferMeters} onChange={(e) => setBufferMeters(Math.max(0, Math.min(500, Number(e.target.value) || 0)))} className="touch-target w-20 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-extrabold font-mono-numbers text-[#114037] focus:outline-none focus:ring-2 focus:ring-[#3CA64C]" />
            </div>
          </div>
        </div>

        {importError && <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">{importError}</div>}
        {bufferResult?.uavCollapsed && (
          <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" /><span>O recuo de {bufferMeters} m excede a largura útil desta parcela. Reduza a distância para gerar o polígono interior UAV.</span>
          </div>
        )}
        <DroneBufferMapPreview result={bufferResult} initialCenter={initialMapCenter} />
      </section>
    </div>
  );
};
