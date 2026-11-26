// src/features/field-inspections/FieldInspectionFormModal.tsx
// Formulário mobile-first para captura de Vistoria (Foto + GPS ou Mapa OpenFreeMap + Categoria)

import React, { useEffect, useRef, useState } from 'react';
import { Camera, Crosshair, Loader2, Map as MapIcon, MapPin, Save, X } from 'lucide-react';
import { FIELD_EVENT_SEVERITIES, FIELD_INSPECTION_CATEGORIES, FIELD_INSPECTION_CATEGORY_META, FieldInspectionMetaSchema, type FieldEventSeverity, type FieldInspectionCategory, type FieldInspectionRecord } from './field-inspection.types.ts';
import { captureCurrentPosition, compressAndStampPhoto } from './field-inspection-capture.service.ts';
import { formatPtDecimalKml } from './field-inspection-kml.service.ts';
import type { ResolvedMapCenter } from './field-inspection-region.helper.ts';
import { FieldCoordinatePickerMap } from './FieldCoordinatePickerMap.tsx';

export interface FieldInspectionFormModalProps {
  readonly isOpen: boolean; readonly uid: string; readonly defaultCropId: number | null; readonly defaultCropName: string;
  readonly initialCenter: ResolvedMapCenter; readonly initialCoords?: { latitude: number; longitude: number } | null;
  readonly onClose: () => void; readonly onSave: (record: FieldInspectionRecord) => Promise<void>;
}

export const FieldInspectionFormModal: React.FC<FieldInspectionFormModalProps> = ({
  isOpen, uid, defaultCropId, defaultCropName, initialCenter, initialCoords, onClose, onSave
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<FieldInspectionCategory>('inspecao');
  const [campaignYear, setCampaignYear] = useState(() => String(new Date().getFullYear()));
  const [bbchStage, setBbchStage] = useState('');
  const [targetEnemyName, setTargetEnemyName] = useState('');
  const [severityLevel, setSeverityLevel] = useState<FieldEventSeverity>('media');
  const [notes, setNotes] = useState('');
  const [latStr, setLatStr] = useState(''); const [lonStr, setLonStr] = useState('');
  const [coordSource, setCoordSource] = useState<'GPS' | 'Mapa' | 'Manual'>('GPS');
  const [showMapPicker, setShowMapPicker] = useState(false); const [accuracy, setAccuracy] = useState<number | null>(null);
  const [capturedAt, setCapturedAt] = useState<string>(() => new Date().toISOString());
  const [gpsLoading, setGpsLoading] = useState(false); const [gpsError, setGpsError] = useState<string | null>(null);
  const [rawPhoto, setRawPhoto] = useState<File | null>(null); const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [stampPhoto, setStampPhoto] = useState(true); const [isSaving, setIsSaving] = useState(false); const [formError, setFormError] = useState<string | null>(null);

  const fetchGps = async () => {
    setGpsLoading(true); setGpsError(null);
    const res = await captureCurrentPosition();
    setGpsLoading(false);
    if (res.position) {
      setLatStr(res.position.latitude.toFixed(6)); setLonStr(res.position.longitude.toFixed(6));
      setAccuracy(res.position.accuracyMeters); setCapturedAt(res.position.capturedAtIso); setCoordSource('GPS');
    } else setGpsError(res.errorMessage);
  };

  useEffect(() => {
    if (!isOpen) return;
    setTitle(''); setCategory('inspecao'); setNotes(''); setFormError(null);
    setRawPhoto(null); setShowMapPicker(false); setGpsError(null); setCapturedAt(new Date().toISOString());
    if (initialCoords) {
      setLatStr(initialCoords.latitude.toFixed(6)); setLonStr(initialCoords.longitude.toFixed(6));
      setAccuracy(null); setCoordSource('Mapa');
    } else { setAccuracy(null); void fetchGps(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialCoords]);

  useEffect(() => {
    if (!rawPhoto) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(rawPhoto);
    setPreviewUrl(url);
    return () => { URL.revokeObjectURL(url); };
  }, [rawPhoto]);

  if (!isOpen) return null;

  const parsedLat = Number(latStr.replace(',', '.'));
  const parsedLon = Number(lonStr.replace(',', '.'));
  const hasValidCoords = latStr.trim() !== '' && lonStr.trim() !== '' && Number.isFinite(parsedLat) && Number.isFinite(parsedLon);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    setFormError(null);
    const nowIso = new Date().toISOString();
    const parsed = FieldInspectionMetaSchema.safeParse({
      uid, cropId: defaultCropId, cropProfileId: defaultCropId, cropName: defaultCropName || 'Modo Rápido (Sem Perfil)',
      campaignYear: Number(campaignYear) || new Date().getFullYear(), bbchStage: bbchStage.trim() || undefined,
      targetEnemyName: targetEnemyName.trim() || undefined, severityLevel,
      title: title.trim() || targetEnemyName.trim() || FIELD_INSPECTION_CATEGORY_META[category].label,
      category, notes: notes.trim(), latitude: parsedLat, longitude: parsedLon,
      accuracyMeters: coordSource === 'GPS' ? accuracy : null, capturedAt, createdAt: nowIso, syncStatus: 'local'
    });
    if (!parsed.success) { setFormError('Indique coordenadas válidas via GPS ou clicando em "Escolher no Mapa".'); return; }
    setIsSaving(true);
    try {
      const photoBlob = rawPhoto ? await compressAndStampPhoto(rawPhoto, { enableVisualStamp: stampPhoto, capturedAtIso: parsed.data.capturedAt, latitude: parsed.data.latitude, longitude: parsed.data.longitude, accuracyMeters: parsed.data.accuracyMeters, cropName: parsed.data.cropName }) : null;
      await onSave({ ...parsed.data, photoBlob });
      onClose();
    } catch (err) {
      console.error('[FieldInspectionFormModal] Erro ao guardar vistoria:', err);
      setFormError('Não foi possível guardar a vistoria localmente.');
    } finally { setIsSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-100 px-5 py-4 flex items-center justify-between z-10">
          <div>
            <h2 className="text-base font-black text-[#114037]">Nova Vistoria de Campo</h2>
            <p className="text-xs text-slate-500 truncate max-w-xs">Parcela: {defaultCropName || 'Geral'}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="touch-target p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-2">
            <input ref={fileInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => setRawPhoto(e.target.files?.[0] ?? null)} />
            <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full touch-target py-3 px-4 rounded-2xl border-2 border-dashed border-[#3CA64C]/50 bg-emerald-50/60 hover:bg-emerald-50 text-[#114037] font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer">
              <Camera className="w-5 h-5 text-[#114037]" />
              <span>{rawPhoto ? 'Substituir Fotografia' : 'Capturar / Selecionar Foto'}</span>
            </button>
            {previewUrl && (
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                <img src={previewUrl} alt="Pré-visualização da vistoria" className="w-full max-h-44 object-cover" />
                <label className="flex items-center gap-2 px-3 py-2 bg-white border-t border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={stampPhoto} onChange={(e) => setStampPhoto(e.target.checked)} className="accent-[#114037] w-4 h-4" />
                  <span>Aplicar carimbo visual (Data/Hora, GPS e Parcela)</span>
                </label>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#114037] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#3CA64C]" /> Localização
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#114037] text-[10px] font-extrabold">{coordSource}</span>
                {coordSource === 'GPS' && accuracy !== null && <span className="font-mono-numbers text-[10px] text-slate-600">±{formatPtDecimalKml(accuracy, 1)} m</span>}
              </span>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={fetchGps} disabled={gpsLoading} className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer">
                  {gpsLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Crosshair className="w-3.5 h-3.5 text-[#114037]" />}<span>GPS</span>
                </button>
                <button type="button" onClick={() => setShowMapPicker((v) => !v)} className={`px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${showMapPicker ? 'bg-[#114037] text-white border-[#114037]' : 'bg-white text-[#114037] border-emerald-300 hover:bg-emerald-50'}`}>
                  <MapIcon className="w-3.5 h-3.5" /><span>{showMapPicker ? 'Ocultar Mapa' : 'Escolher no Mapa'}</span>
                </button>
              </div>
            </div>
            {gpsError && <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5">{gpsError}</p>}
            {showMapPicker && (
              <FieldCoordinatePickerMap
                initialCenter={initialCenter}
                selectedLat={hasValidCoords ? parsedLat : null}
                selectedLon={hasValidCoords ? parsedLon : null}
                onPick={(lat, lon) => { setLatStr(lat.toFixed(6)); setLonStr(lon.toFixed(6)); setAccuracy(null); setCoordSource('Mapa'); setGpsError(null); }}
              />
            )}
            <div className="grid grid-cols-2 gap-2">
              <input type="text" inputMode="decimal" value={latStr} onChange={(e) => { setLatStr(e.target.value); setCoordSource('Manual'); }} placeholder="Latitude (ex. 39.4006)" className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono-numbers text-slate-800" />
              <input type="text" inputMode="decimal" value={lonStr} onChange={(e) => { setLonStr(e.target.value); setCoordSource('Manual'); }} placeholder="Longitude (ex. -9.1091)" className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono-numbers text-slate-800" />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-extrabold text-slate-700">Categoria</span>
            <div className="flex flex-wrap gap-1.5">
              {FIELD_INSPECTION_CATEGORIES.map((cat) => (
                <button key={cat} type="button" onClick={() => setCategory(cat)} className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${category === cat ? 'bg-[#114037] text-white border-[#114037]' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}>
                  {FIELD_INSPECTION_CATEGORY_META[cat].label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <input type="number" min="2000" max="2100" value={campaignYear} onChange={(e) => setCampaignYear(e.target.value)} placeholder="Campanha (2026)" className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-900" />
              <input type="text" value={bbchStage} onChange={(e) => setBbchStage(e.target.value)} placeholder="BBCH (ex.: 65)" maxLength={40} className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-900" />
              <div className="col-span-2 sm:col-span-1 flex gap-1">
                {FIELD_EVENT_SEVERITIES.map((sev) => (
                  <button key={sev} type="button" onClick={() => setSeverityLevel(sev)} className={`flex-1 py-1.5 rounded-xl border text-[10px] font-black uppercase cursor-pointer ${severityLevel === sev ? 'bg-[#114037] text-white border-[#114037]' : 'bg-white text-slate-600 border-slate-200'}`}>{sev}</button>
                ))}
              </div>
            </div>
            <input type="text" value={targetEnemyName} onChange={(e) => setTargetEnemyName(e.target.value)} placeholder="Inimigo cultural (ex.: Míldio, Traça-da-uva...)" maxLength={120} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900" />
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título curto (ex.: Foco na bordadura norte)" maxLength={120} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900" />
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observações de campo..." rows={2} maxLength={1000} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 resize-none" />
          </div>

          {formError && <p role="alert" className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">{formError}</p>}

          <button type="submit" disabled={isSaving} className="w-full touch-target py-3 rounded-2xl bg-[#114037] hover:bg-[#1D734B] text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? 'A comprimir e guardar...' : 'Guardar Vistoria Offline'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
