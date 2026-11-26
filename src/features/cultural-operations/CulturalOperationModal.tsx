// src/features/cultural-operations/CulturalOperationModal.tsx
// Modal offline-first de Diagnóstico Fitossanitário + Fatores de Produção (<= 165 LOC, Solar Light Mode)

import React, { useState } from 'react';
import { ClipboardList, X } from 'lucide-react';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown.tsx';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData.ts';
import {
  IDENTIFICATION_METHODS,
  IDENTIFICATION_METHOD_LABELS,
  PHYTOSANITARY_DIAGNOSIS_SECTION_TITLE,
  createEmptyPhytosanitaryDiagnosis,
  type IdentificationMethod,
  type PhytosanitaryDiagnosisData
} from './phytosanitary-diagnosis.types.ts';
import { ProductionInputsSelector } from './ProductionInputsSelector.tsx';
import type { CulturalOperationDraftRecord, ProductionInputEntry } from './production-inputs.types.ts';

const METHOD_OPTIONS: CatalogSelectOption[] = IDENTIFICATION_METHODS.map((m) => ({
  id: m,
  label: IDENTIFICATION_METHOD_LABELS[m]
}));

export interface CulturalOperationModalProps {
  isOpen: boolean;
  uid: string;
  cropId?: number | null;
  cropName?: string;
  defaultCultura?: string;
  onClose: () => void;
  onSave: (record: CulturalOperationDraftRecord) => Promise<void>;
}

const INPUT_CLS =
  'w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 outline-none focus:border-[#114037]';

export const CulturalOperationModal: React.FC<CulturalOperationModalProps> = ({
  isOpen, uid, cropId = null, cropName = 'Exploração Geral', defaultCultura = '', onClose, onSave
}) => {
  const [campanha, setCampanha] = useState(String(new Date().getFullYear()));
  const [diagnosis, setDiagnosis] = useState<PhytosanitaryDiagnosisData>(() => createEmptyPhytosanitaryDiagnosis(defaultCultura));
  const [inputs, setInputs] = useState<ProductionInputEntry[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const updateDiag = (patch: Partial<PhytosanitaryDiagnosisData>) => setDiagnosis((p) => ({ ...p, ...patch }));

  const handleSave = async () => {
    if (!uid || isSaving) return;
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      await onSave({
        uid, cropId, cropName, campanha: campanha.trim() || undefined,
        diagnosis, inputs, createdAt: now, updatedAt: now
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in" role="dialog" aria-modal="true">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="p-5 bg-[#114037] text-white flex items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200 block">Operação Cultural · Rascunho Offline</span>
            <h3 className="text-base font-black leading-tight mt-0.5 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#3CA64C]" />
              <span>{PHYTOSANITARY_DIAGNOSIS_SECTION_TITLE} & Fatores de Produção</span>
            </h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="space-y-3">
            <span className="text-xs font-black uppercase tracking-wider text-[#114037] block">{PHYTOSANITARY_DIAGNOSIS_SECTION_TITLE}</span>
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
              <SearchableRoundedDropdown
                label="Método de Identificação"
                value={IDENTIFICATION_METHOD_LABELS[diagnosis.metodoIdentificacao]}
                selectedId={diagnosis.metodoIdentificacao}
                options={METHOD_OPTIONS}
                usePortal
                onSelectOption={(o) => updateDiag({ metodoIdentificacao: o.id as IdentificationMethod })}
              />
              <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Modelo de Previsão (opcional)</span><input type="text" value={diagnosis.modeloPrevisaoUtilizado ?? ''} onChange={(e) => updateDiag({ modeloPrevisaoUtilizado: e.target.value })} placeholder="Ex: RIMpro, Regra 3-10…" className={INPUT_CLS} /></label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Nível Económico de Ataque (NEA)</span><input type="text" value={diagnosis.nivelEconomicoAtaque} onChange={(e) => updateDiag({ nivelEconomicoAtaque: e.target.value })} placeholder="Ex: > 5% folhas com sintomas" className={INPUT_CLS} /></label>
              <label className="block space-y-1"><span className="text-xs font-bold text-slate-700 block">Justificação da Intervenção</span><input type="text" value={diagnosis.justificacaoIntervencao} onChange={(e) => updateDiag({ justificacaoIntervencao: e.target.value })} placeholder="Ex: Proteção preventiva pré-chuva" className={INPUT_CLS} /></label>
            </div>
          </div>

          <ProductionInputsSelector entries={inputs} onChange={setInputs} />
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button type="button" onClick={onClose} className="min-h-[48px] px-4 rounded-2xl bg-white border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer touch-target">Cancelar</button>
          <button type="button" disabled={isSaving} onClick={handleSave} className="min-h-[48px] px-5 rounded-2xl bg-[#3CA64C] hover:bg-[#329040] text-white font-black text-xs cursor-pointer touch-target disabled:opacity-50">{isSaving ? 'A guardar…' : 'Guardar Rascunho'}</button>
        </div>
      </div>
    </div>
  );
};
