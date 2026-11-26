// src/features/cultural-operations/CulturalOperationTab.tsx
// Separador 2 de página inteira: Diagnóstico Fitossanitário & Fatores de Produção com ligação direta a Vistorias (<= 165 LOC)

import React, { useEffect, useState } from 'react';
import { ClipboardList, Link2, Plus, Save, Trash2 } from 'lucide-react';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown.tsx';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData.ts';
import type { FieldInspectionRecord } from '../field-inspections/field-inspection.types.ts';
import {
  IDENTIFICATION_METHODS, IDENTIFICATION_METHOD_LABELS, PHYTOSANITARY_DIAGNOSIS_SECTION_TITLE,
  createEmptyPhytosanitaryDiagnosis, type IdentificationMethod, type PhytosanitaryDiagnosisData
} from './phytosanitary-diagnosis.types.ts';
import { ProductionInputsSelector } from './ProductionInputsSelector.tsx';
import type { CulturalOperationDraftRecord, ProductionInputEntry } from './production-inputs.types.ts';

const METHOD_OPTIONS: CatalogSelectOption[] = IDENTIFICATION_METHODS.map((m) => ({ id: m, label: IDENTIFICATION_METHOD_LABELS[m] }));
const INPUT_CLS = 'w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 outline-none focus:border-[#114037]';

export interface CulturalOperationTabProps {
  uid: string;
  cropId: number | null;
  cropName: string;
  defaultCultura: string;
  linkedInspection?: FieldInspectionRecord | null;
  drafts: readonly CulturalOperationDraftRecord[];
  onClearLinkedInspection?: () => void;
  onSaveDraft: (record: CulturalOperationDraftRecord) => Promise<void>;
  onDeleteDraft: (id?: number) => Promise<void>;
}

export const CulturalOperationTab: React.FC<CulturalOperationTabProps> = ({
  uid, cropId, cropName, defaultCultura, linkedInspection, drafts, onClearLinkedInspection, onSaveDraft, onDeleteDraft
}) => {
  const [showForm, setShowForm] = useState(Boolean(linkedInspection));
  const [campanha, setCampanha] = useState(String(new Date().getFullYear()));
  const [diagnosis, setDiagnosis] = useState<PhytosanitaryDiagnosisData>(() => createEmptyPhytosanitaryDiagnosis(defaultCultura));
  const [inputs, setInputs] = useState<ProductionInputEntry[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!linkedInspection) return;
    setShowForm(true);
    setCampanha(String(linkedInspection.campaignYear ?? new Date().getFullYear()));
    setDiagnosis((prev) => ({
      ...prev,
      cultura: defaultCultura || prev.cultura,
      estadoFenologicoBbch: linkedInspection.bbchStage || prev.estadoFenologicoBbch,
      inimigoCultural: linkedInspection.targetEnemyName || linkedInspection.title || prev.inimigoCultural,
      justificacaoIntervencao: linkedInspection.notes || prev.justificacaoIntervencao
    }));
  }, [linkedInspection, defaultCultura]);

  const updateDiag = (patch: Partial<PhytosanitaryDiagnosisData>) => setDiagnosis((p) => ({ ...p, ...patch }));

  const handleSave = async () => {
    if (!uid || isSaving) return;
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      await onSaveDraft({
        uid, cropId, cropName, campanha: campanha.trim() || undefined,
        diagnosis: { ...diagnosis, cultura: diagnosis.cultura || defaultCultura },
        inputs, createdAt: now, updatedAt: now
      });
      setDiagnosis(createEmptyPhytosanitaryDiagnosis(defaultCultura));
      setInputs([]);
      setShowForm(false);
      onClearLinkedInspection?.();
    } finally { setIsSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-[#3CA64C] block">OPERAÇÃO CULTURAL · PÁGINA INTEIRA</span>
          <h3 className="text-sm sm:text-base font-black text-[#114037]">{PHYTOSANITARY_DIAGNOSIS_SECTION_TITLE} &amp; Fatores de Produção</h3>
        </div>
        <button type="button" onClick={() => setShowForm((v) => !v)} className="min-h-[42px] px-4 rounded-xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer touch-target">
          <Plus className="w-4 h-4 text-[#3CA64C]" /><span>{showForm ? 'Ver Lista Guardada' : 'Novo Diagnóstico & Fatores'}</span>
        </button>
      </div>

      {linkedInspection && (
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs text-[#114037]">
          <span className="font-bold inline-flex items-center gap-1.5"><Link2 className="w-4 h-4 text-[#1D734B]" />Ligado à vistoria: <strong>{linkedInspection.title}</strong> ({linkedInspection.cropName})</span>
          {onClearLinkedInspection && <button type="button" onClick={onClearLinkedInspection} className="text-[11px] font-extrabold underline cursor-pointer">Desligar</button>}
        </div>
      )}

      {showForm && (
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Cultura</span><input type="text" value={diagnosis.cultura} onChange={(e) => updateDiag({ cultura: e.target.value })} placeholder="Ex: Vinha, Pereira…" className={INPUT_CLS} /></label>
            <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Estado BBCH</span><input type="text" value={diagnosis.estadoFenologicoBbch} onChange={(e) => updateDiag({ estadoFenologicoBbch: e.target.value })} placeholder="Ex: BBCH 65" className={`${INPUT_CLS} input-mono`} /></label>
            <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Campanha</span><input type="text" value={campanha} onChange={(e) => setCampanha(e.target.value)} className={`${INPUT_CLS} input-mono`} /></label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Inimigo Cultural</span><input type="text" value={diagnosis.inimigoCultural} onChange={(e) => updateDiag({ inimigoCultural: e.target.value })} placeholder="Ex: Míldio, Bichado-da-fruta…" className={INPUT_CLS} /></label>
            <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Alvo Biológico</span><input type="text" value={diagnosis.alvoBiologico} onChange={(e) => updateDiag({ alvoBiologico: e.target.value })} placeholder="Ex: Plasmopara viticola" className={INPUT_CLS} /></label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SearchableRoundedDropdown label="Método de Identificação" value={IDENTIFICATION_METHOD_LABELS[diagnosis.metodoIdentificacao]} selectedId={diagnosis.metodoIdentificacao} options={METHOD_OPTIONS} usePortal onSelectOption={(o) => updateDiag({ metodoIdentificacao: o.id as IdentificationMethod })} />
            <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Modelo de Previsão (opcional)</span><input type="text" value={diagnosis.modeloPrevisaoUtilizado ?? ''} onChange={(e) => updateDiag({ modeloPrevisaoUtilizado: e.target.value })} placeholder="Ex: RIMpro, Regra 3-10…" className={INPUT_CLS} /></label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Nível Económico de Ataque (NEA)</span><input type="text" value={diagnosis.nivelEconomicoAtaque} onChange={(e) => updateDiag({ nivelEconomicoAtaque: e.target.value })} placeholder="Ex: > 5% folhas com sintomas" className={INPUT_CLS} /></label>
            <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Justificação da Intervenção</span><input type="text" value={diagnosis.justificacaoIntervencao} onChange={(e) => updateDiag({ justificacaoIntervencao: e.target.value })} placeholder="Ex: Proteção preventiva pré-chuva" className={INPUT_CLS} /></label>
          </div>
          <ProductionInputsSelector entries={inputs} onChange={setInputs} />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" onClick={() => setShowForm(false)} className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer">Cancelar</button>
            <button type="button" disabled={isSaving || !uid} onClick={handleSave} className="min-h-[44px] px-5 rounded-xl bg-[#3CA64C] hover:bg-[#329040] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"><Save className="w-4 h-4" /><span>{isSaving ? 'A guardar…' : 'Guardar Diagnóstico & Fatores'}</span></button>
          </div>
        </div>
      )}

      {drafts.length === 0 ? (
        <div className="py-10 text-center space-y-2 bg-slate-50/70 rounded-2xl border border-slate-200">
          <ClipboardList className="w-8 h-8 text-[#3CA64C] mx-auto" />
          <p className="text-sm font-extrabold text-[#114037]">Ainda sem diagnósticos guardados nesta parcela</p>
          <p className="text-xs text-slate-500">Crie um diagnóstico acima ou converta diretamente um Pin/Vistoria do mapa.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {drafts.map((d) => (
            <article key={d.id} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2 shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono font-bold text-[#1D734B] uppercase">{d.campanha || d.createdAt.slice(0, 4)} · {d.diagnosis.estadoFenologicoBbch || 'BBCH N/D'}</span>
                  <h4 className="text-sm font-black text-[#114037]">{d.diagnosis.inimigoCultural || 'Diagnóstico Fitossanitário'}</h4>
                  <p className="text-xs text-slate-600">{d.cropName || d.diagnosis.cultura}</p>
                </div>
                <button type="button" onClick={() => { void onDeleteDraft(d.id); }} aria-label="Eliminar rascunho" className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
              {d.inputs.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {d.inputs.map((inp, i) => <span key={`${inp.numeroAutorizacao}-${i}`} className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-[#114037]">{inp.nomeComercial} ({inp.numeroAutorizacao})</span>)}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
