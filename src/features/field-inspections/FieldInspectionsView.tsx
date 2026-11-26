// src/features/field-inspections/FieldInspectionsView.tsx
// Monitorização da Cultura em 4 Separadores de Página Inteira (Zero Popups + Geometria do Perfil + Exportação PDF Centralizada) (<= 195 LOC)

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarRange, CheckCircle2, ChevronLeft, ClipboardList, Download, Droplets, FileCheck2, List, Map as MapIcon, Plus, Upload } from 'lucide-react';
import { db } from '../../db/db.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useSubscriptionGate } from '../../hooks/useSubscriptionGate.ts';
import { FeatureGateBadge } from '../../components/gating/FeatureGateBadge.tsx';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown.tsx';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData.ts';
import { isValidOwnerId } from '../perfis/services/profileOwnership.ts';
import { loadScopedWeatherCultures } from '../weather/utils/weatherProfileLoader.ts';
import { boundaryGeoJsonToKmlOverlay, computeRingCentroidLatLon, parseParcelBoundaryRing } from '../perfis/services/parcel-boundary.helper.ts';
import type { ApplicationEfficiencyTestRecord } from '../application-efficiency/application-efficiency.types.ts';
import type { CulturalOperationDraftRecord } from '../cultural-operations/production-inputs.types.ts';
import { CulturalOperationTab } from '../cultural-operations/CulturalOperationTab.tsx';
import { ApplicationEfficiencyTab } from '../application-efficiency/ApplicationEfficiencyTab.tsx';
import type { FieldInspectionRecord, FieldMapFeatureRecord, KmlOverlayShape } from './field-inspection.types.ts';
import { downloadFieldInspectionsKml, parseKmlOverlayShapes } from './field-inspection-kml.service.ts';
import { resolveFieldMapInitialCenter } from './field-inspection-region.helper.ts';
import { FieldInspectionFormModal } from './FieldInspectionFormModal.tsx';
import { FieldInspectionMap } from './FieldInspectionMap.tsx';
import { FieldInspectionsRecordsList, FieldMapFeaturesList } from './FieldMapFeaturesList.tsx';
import { MultiYearCropEvolutionTab } from './MultiYearCropEvolutionTab.tsx';

type MonitoringTabId = 'mapa_vistorias' | 'diagnostico_fatores' | 'eficiencia_aplicacao' | 'evolucao_plurianual';

export const FieldInspectionsView: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { canAccess } = useSubscriptionGate();
  const uid = user?.id || user?.uid || '';
  const ownerKeys = useMemo(() => Array.from(new Set([user?.id, user?.uid].filter((v): v is string => isValidOwnerId(v)))), [user?.id, user?.uid]);

  const cultures = useLiveQuery(() => loadScopedWeatherCultures(uid, ownerKeys), [uid, ownerKeys]) ?? [];
  const allRecords = useLiveQuery<FieldInspectionRecord[]>(async () => (uid ? (await db.field_inspections.where('uid').equals(uid).toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []), [uid]) ?? [];
  const allFeatures = useLiveQuery<FieldMapFeatureRecord[]>(async () => (uid ? (await db.field_map_features.where('uid').equals(uid).toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []), [uid]) ?? [];
  const allTests = useLiveQuery<ApplicationEfficiencyTestRecord[]>(async () => (uid ? (await db.application_efficiency_tests.where('uid').equals(uid).toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []), [uid]) ?? [];
  const allDrafts = useLiveQuery<CulturalOperationDraftRecord[]>(async () => (uid ? (await db.cultural_operation_drafts.where('uid').equals(uid).toArray()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []), [uid]) ?? [];

  const [activeTab, setActiveTab] = useState<MonitoringTabId>('mapa_vistorias');
  const [selectedCropIdStr, setSelectedCropIdStr] = useState<string>('');
  const [viewMode, setViewMode] = useState<'mapa' | 'lista'>('mapa');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialCoords, setModalInitialCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [linkedInspection, setLinkedInspection] = useState<FieldInspectionRecord | null>(null);
  const [kmlShapes, setKmlShapes] = useState<KmlOverlayShape[]>([]);
  const [thumbUrls, setThumbUrls] = useState<Record<number, string>>({});
  const kmlInputRef = useRef<HTMLInputElement | null>(null);
  const canUseInspections = canAccess('offlineFieldInspections');

  const cropOptions = useMemo<CatalogSelectOption[]>(() => [
    { id: '', label: 'Modo Rápido (Sem Perfil — Todas / Avulso)' },
    ...cultures.map((c) => ({ id: String(c.id ?? ''), label: `${c.name}${c.crop_type && c.crop_type !== c.name ? ` (${c.crop_type})` : ''}` }))
  ], [cultures]);

  const selectedCrop = useMemo(() => (selectedCropIdStr ? cultures.find((c) => String(c.id) === selectedCropIdStr) ?? null : null), [cultures, selectedCropIdStr]);
  const filteredRecords = useMemo(() => (selectedCrop?.id ? allRecords.filter((r) => r.cropId === selectedCrop.id || r.cropProfileId === selectedCrop.id) : allRecords), [allRecords, selectedCrop?.id]);
  const filteredFeatures = useMemo(() => (selectedCrop?.id ? allFeatures.filter((f) => f.cropId === selectedCrop.id || f.cropProfileId === selectedCrop.id) : allFeatures), [allFeatures, selectedCrop?.id]);
  const filteredTests = useMemo(() => (selectedCrop?.id ? allTests.filter((t) => t.cropId === selectedCrop.id) : allTests), [allTests, selectedCrop?.id]);
  const filteredDrafts = useMemo(() => (selectedCrop?.id ? allDrafts.filter((d) => d.cropId === selectedCrop.id) : allDrafts), [allDrafts, selectedCrop?.id]);
  const hasExportableKml = filteredRecords.length > 0 || filteredFeatures.length > 0;

  // Propaga automaticamente a geometria EPSG:3763 guardada no Perfil Cultura para o mapa
  const mergedKmlShapes = useMemo(() => {
    const profileOverlay = selectedCrop ? boundaryGeoJsonToKmlOverlay(selectedCrop.boundaryGeoJson, selectedCrop.name) : null;
    return profileOverlay ? [profileOverlay, ...kmlShapes] : kmlShapes;
  }, [selectedCrop, kmlShapes]);

  const initialMapCenter = useMemo(() => {
    const ext = profile as (typeof profile & { distrito?: string; concelho?: string; district?: string; municipality?: string }) | null;
    const centroid = selectedCrop ? computeRingCentroidLatLon(parseParcelBoundaryRing(selectedCrop.boundaryGeoJson)) : null;
    return resolveFieldMapInitialCenter({
      distrito: ext?.distrito ?? ext?.district ?? null, concelho: ext?.concelho ?? ext?.municipality ?? null,
      city: profile?.city ?? null, address: profile?.address ?? null,
      parcelLatitude: centroid?.latitude ?? selectedCrop?.latitude ?? null,
      parcelLongitude: centroid?.longitude ?? selectedCrop?.longitude ?? null,
      parcelMunicipality: selectedCrop?.municipality ?? null, parcelRegion: selectedCrop?.admin_region ?? null
    });
  }, [profile, selectedCrop]);

  useEffect(() => {
    const next: Record<number, string> = {};
    for (const rec of filteredRecords) { if (rec.id != null && rec.photoBlob) next[rec.id] = URL.createObjectURL(rec.photoBlob); }
    setThumbUrls(next);
    return () => { Object.values(next).forEach((u) => URL.revokeObjectURL(u)); };
  }, [filteredRecords]);

  const reportsUrl = selectedCrop?.id ? `/definicoes?tab=relatorios&cropId=${selectedCrop.id}` : '/definicoes?tab=relatorios';
  const parcelDisplayName = selectedCrop?.name ?? 'Modo Rápido (Sem Perfil)';

  const handleAssociateRecord = async (id?: number) => {
    if (id != null && selectedCrop?.id) await db.field_inspections.update(id, { cropId: selectedCrop.id, cropProfileId: selectedCrop.id, cropName: selectedCrop.name });
  };
  const handleAssociateFeature = async (id?: number) => {
    if (id != null && selectedCrop?.id) await db.field_map_features.update(id, { cropId: selectedCrop.id, cropProfileId: selectedCrop.id, cropName: selectedCrop.name });
  };

  const TABS: ReadonlyArray<{ id: MonitoringTabId; label: string; icon: React.ReactNode }> = [
    { id: 'mapa_vistorias', label: 'Mapa & Vistorias', icon: <MapIcon className="w-3.5 h-3.5" /> },
    { id: 'diagnostico_fatores', label: 'Diagnóstico & Fatores de Produção', icon: <ClipboardList className="w-3.5 h-3.5" /> },
    { id: 'eficiencia_aplicacao', label: 'Eficiência da Aplicação', icon: <Droplets className="w-3.5 h-3.5" /> },
    { id: 'evolucao_plurianual', label: 'Evolução Plurianual', icon: <CalendarRange className="w-3.5 h-3.5" /> }
  ];

  return (
    <div className="w-full space-y-4 pb-8 animate-fade-in">
      <header className="bg-white p-3 sm:p-3.5 rounded-2xl md:rounded-3xl border border-slate-200/90 shadow-soft flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={() => navigate('/ferramentas')} className="p-2 sm:p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl flex items-center gap-1.5 text-xs font-bold touch-target cursor-pointer shrink-0">
            <ChevronLeft className="w-4 h-4 text-[#114037]" /><span className="hidden sm:inline">Voltar às Ferramentas</span><span className="sm:hidden">Voltar</span>
          </button>
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#3CA64C] leading-none">MONITORIZAÇÃO</span>
            <h1 className="text-sm sm:text-base md:text-lg font-black text-[#114037] leading-tight truncate">Monitorização da Cultura</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => navigate(reportsUrl)} className="touch-target px-3.5 py-2 rounded-xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer">
            <FileCheck2 className="w-4 h-4 text-[#3CA64C]" /><span>Relatórios &amp; Conformidade</span>
          </button>
          {canUseInspections ? <div className="hidden sm:flex px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-extrabold rounded-full items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /><span>Ativa</span></div> : <FeatureGateBadge feature="offlineFieldInspections" locked label="Monitorização da Cultura" />}
        </div>
      </header>

      <section className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-soft space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="w-full lg:max-w-sm">
            <SearchableRoundedDropdown label="Cultura / Parcela (ou Modo Rápido Sem Perfil)" value={cropOptions.find((o) => o.id === selectedCropIdStr)?.label ?? cropOptions[0].label} selectedId={selectedCropIdStr} options={cropOptions} placeholder="Selecionar parcela ou Modo Rápido..." usePortal onSelectOption={(opt) => setSelectedCropIdStr(opt.id)} onClear={selectedCropIdStr ? () => setSelectedCropIdStr('') : undefined} />
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200">
            {TABS.map((t) => (
              <button key={t.id} type="button" onClick={() => setActiveTab(t.id)} className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${activeTab === t.id ? 'bg-[#114037] text-white shadow-xs' : 'text-slate-600 hover:bg-white'}`}>
                {t.icon}<span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'mapa_vistorias' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => { setModalInitialCoords(null); setIsModalOpen(true); }} disabled={!canUseInspections || !uid} className="touch-target px-4 py-2 rounded-xl bg-[#3CA64C] hover:bg-[#329040] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"><Plus className="w-4 h-4" /><span>Nova Vistoria</span></button>
                <input ref={kmlInputRef} type="file" accept=".kml,application/vnd.google-earth.kml+xml" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setKmlShapes(parseKmlOverlayShapes(await f.text())); setViewMode('mapa'); } e.target.value = ''; }} />
                <button type="button" onClick={() => kmlInputRef.current?.click()} className="touch-target px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"><Upload className="w-3.5 h-3.5 text-[#114037]" /><span>Overlay KML</span></button>
                <button type="button" disabled={!canUseInspections || !hasExportableKml} onClick={() => downloadFieldInspectionsKml(filteredRecords, `DATERRA Smart — ${parcelDisplayName}`, filteredFeatures)} className="touch-target px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"><Download className="w-3.5 h-3.5 text-[#114037]" /><span>Exportar KML</span></button>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button type="button" onClick={() => setViewMode('mapa')} className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer ${viewMode === 'mapa' ? 'bg-white text-[#114037] shadow-xs' : 'text-slate-600'}`}><MapIcon className="w-3.5 h-3.5" /> Mapa</button>
                <button type="button" onClick={() => setViewMode('lista')} className={`px-3 py-1.5 rounded-lg text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer ${viewMode === 'lista' ? 'bg-white text-[#114037] shadow-xs' : 'text-slate-600'}`}><List className="w-3.5 h-3.5" /> Lista ({filteredRecords.length + filteredFeatures.length})</button>
              </div>
            </div>
            {viewMode === 'mapa' ? (
              <FieldInspectionMap records={filteredRecords} savedFeatures={filteredFeatures} kmlShapes={mergedKmlShapes} initialCenter={initialMapCenter} canEdit={canUseInspections && Boolean(uid)} onSavePin={async (name, latitude, longitude) => { if (uid) await db.field_map_features.add({ uid, cropId: selectedCrop?.id ?? null, cropProfileId: selectedCrop?.id ?? null, cropName: parcelDisplayName, campaignYear: new Date().getFullYear(), type: 'pin', name, latitude, longitude, notes: '', createdAt: new Date().toISOString() }); }} onSaveArea={async (name, coordinates, areaHectares) => { if (uid) await db.field_map_features.add({ uid, cropId: selectedCrop?.id ?? null, cropProfileId: selectedCrop?.id ?? null, cropName: parcelDisplayName, campaignYear: new Date().getFullYear(), type: 'area', name, coordinates, areaHectares, notes: '', createdAt: new Date().toISOString() }); }} onStartInspectionAt={(lat, lon) => { setModalInitialCoords({ latitude: lat, longitude: lon }); setIsModalOpen(true); }} />
            ) : (
              <div className="space-y-4">
                <FieldInspectionsRecordsList records={filteredRecords} thumbUrls={thumbUrls} canAssociateToActiveParcel={Boolean(selectedCrop?.id)} activeParcelName={selectedCrop?.name} onAssociateToParcel={handleAssociateRecord} onConvertToDiagnosis={(rec) => { setLinkedInspection(rec); setActiveTab('diagnostico_fatores'); }} onDeleteRecord={async (id) => { if (id != null) await db.field_inspections.delete(id); }} />
                <FieldMapFeaturesList features={filteredFeatures} canAssociateToActiveParcel={Boolean(selectedCrop?.id)} onAssociateFeature={handleAssociateFeature} onDeleteFeature={async (id) => { if (id != null) await db.field_map_features.delete(id); }} />
              </div>
            )}
          </div>
        )}

        {activeTab === 'diagnostico_fatores' && <CulturalOperationTab uid={uid} cropId={selectedCrop?.id ?? null} cropName={parcelDisplayName} defaultCultura={selectedCrop?.crop_type ?? ''} linkedInspection={linkedInspection} drafts={filteredDrafts} onClearLinkedInspection={() => setLinkedInspection(null)} onSaveDraft={async (rec) => { await db.cultural_operation_drafts.add(rec); }} onDeleteDraft={async (id) => { if (id != null) await db.cultural_operation_drafts.delete(id); }} />}
        {activeTab === 'eficiencia_aplicacao' && <ApplicationEfficiencyTab uid={uid} cropId={selectedCrop?.id ?? null} cropName={parcelDisplayName} subBlocks={selectedCrop?.subBlocks ?? []} inspections={filteredRecords} tests={filteredTests} onSaveTest={async (rec) => { if (rec.id != null) await db.application_efficiency_tests.put(rec); else await db.application_efficiency_tests.add(rec); }} onDeleteTest={async (id) => { if (id != null) await db.application_efficiency_tests.delete(id); }} />}
        {activeTab === 'evolucao_plurianual' && <MultiYearCropEvolutionTab parcelLabel={parcelDisplayName} cropProfileId={selectedCrop?.id ?? null} inspections={allRecords} features={allFeatures} efficiencyTests={allTests} />}
      </section>

      <FieldInspectionFormModal isOpen={isModalOpen} uid={uid} defaultCropId={selectedCrop?.id ?? null} defaultCropName={parcelDisplayName} initialCenter={initialMapCenter} initialCoords={modalInitialCoords} onClose={() => setIsModalOpen(false)} onSave={async (rec) => { await db.field_inspections.add(rec); }} />
    </div>
  );
};
