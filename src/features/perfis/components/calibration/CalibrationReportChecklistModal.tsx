// src/features/perfis/components/calibration/CalibrationReportChecklistModal.tsx
// Modal Checklist único "Exportar PDF" com seleção automática do Anexo CIPP DGAV 2021 (<= 160 LOC, Solar Light Mode)

import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText, ShieldCheck, X } from 'lucide-react';
import type { EquipmentType } from '../../../../schemas/equipment.schema.ts';
import { resolveCippAnnexForEquipmentType, type CippAnnexId } from '../../../profiles/data/cipp-dgav-2021.ts';

export interface CalibrationPdfChecklistSelection {
  includeAgronomicCalibration: boolean;
  includeCippPreInspection: boolean;
  cippAnnexId: CippAnnexId;
  includeEppoBalance: boolean;
  includeDriftAndWeather: boolean;
  includeNozzleCurve: boolean;
}

export interface CalibrationReportChecklistModalProps {
  isOpen: boolean;
  equipmentName?: string | null;
  equipmentType?: EquipmentType | string | null;
  isGenerating?: boolean;
  isPro?: boolean;
  onClose: () => void;
  onConfirmExport: (selection: CalibrationPdfChecklistSelection) => void;
}

export const CalibrationReportChecklistModal: React.FC<CalibrationReportChecklistModalProps> = ({
  isOpen, equipmentName, equipmentType, isGenerating = false, isPro = false, onClose, onConfirmExport
}) => {
  const [includeAgronomicCalibration, setIncludeAgronomicCalibration] = useState(true);
  const [includeCippPreInspection, setIncludeCippPreInspection] = useState(true);
  const [includeEppoBalance, setIncludeEppoBalance] = useState(true);
  const [includeDriftAndWeather, setIncludeDriftAndWeather] = useState(true);
  const [includeNozzleCurve, setIncludeNozzleCurve] = useState(true);

  const cippAnnex = useMemo(() => resolveCippAnnexForEquipmentType(equipmentType), [equipmentType]);
  if (!isOpen) return null;

  const canExport = includeAgronomicCalibration || includeCippPreInspection;
  const applyPreset = (preset: 'full' | 'calibration' | 'cipp') => {
    setIncludeAgronomicCalibration(preset !== 'cipp');
    setIncludeCippPreInspection(preset !== 'calibration');
    if (preset === 'full') { setIncludeEppoBalance(true); setIncludeDriftAndWeather(true); setIncludeNozzleCurve(true); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in" role="dialog" aria-modal="true" aria-labelledby="cal-pdf-modal-title">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-5 bg-[#114037] text-white flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200 block">Exportação Auditável · DATERRA Smart</span>
            <h3 id="cal-pdf-modal-title" className="text-base font-black leading-tight mt-0.5">Exportar Relatório PDF</h3>
            {equipmentName && <p className="text-[11px] text-emerald-100 mt-1 truncate">Equipamento: {equipmentName}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar janela" className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'full' as const, label: 'Pacote Completo' },
              { id: 'calibration' as const, label: 'Só Calibração' },
              { id: 'cipp' as const, label: 'Só Pré-Inspeção CIPP' }
            ].map((p) => (
              <button key={p.id} type="button" onClick={() => applyPreset(p.id)} className="min-h-[36px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-extrabold text-[#114037] cursor-pointer">
                {p.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">Documentos a Emitir</span>
            <label className="min-h-[48px] flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer touch-target">
              <input type="checkbox" checked={includeAgronomicCalibration} onChange={(e) => setIncludeAgronomicCalibration(e.target.checked)} className="w-5 h-5 accent-[#114037] rounded mt-0.5 shrink-0" />
              <span className="text-xs">
                <strong className="font-extrabold text-[#114037] block">Ficha de Calibração Agronómica</strong>
                <span className="text-[11px] text-slate-600">Norma EPPO PP 1/239 · Diretiva 2009/128/CE · Selo SHA-256</span>
              </span>
            </label>

            <label className="min-h-[48px] flex items-start gap-3 p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 cursor-pointer touch-target">
              <input type="checkbox" checked={includeCippPreInspection} onChange={(e) => setIncludeCippPreInspection(e.target.checked)} className="w-5 h-5 accent-[#114037] rounded mt-0.5 shrink-0" />
              <span className="text-xs">
                <strong className="font-extrabold text-[#114037] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#1D734B] shrink-0" />
                  <span>Lista de Verificação Pré-Inspeção CIPP</span>
                </strong>
                <span className="text-[11px] text-slate-700 block mt-0.5">
                  DL n.º 78/2020 · Boletim DGAV 2021 — <strong>{cippAnnex.title}</strong> ({cippAnnex.rubrics.length} rubricas)
                </span>
              </span>
            </label>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">Secções Técnicas a Incluir</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { label: 'Balanço EPPO', checked: includeEppoBalance, set: setIncludeEppoBalance },
                { label: 'Deriva & Meteo', checked: includeDriftAndWeather, set: setIncludeDriftAndWeather },
                { label: 'Curva de Bicos', checked: includeNozzleCurve, set: setIncludeNozzleCurve }
              ].map((sec) => (
                <label key={sec.label} className="min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-[11px] font-bold text-slate-800">
                  <input type="checkbox" checked={sec.checked} onChange={(e) => sec.set(e.target.checked)} className="w-4 h-4 accent-[#114037] rounded shrink-0" />
                  <span>{sec.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button type="button" onClick={onClose} className="min-h-[48px] px-4 rounded-2xl bg-white border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-100 cursor-pointer touch-target">
            Cancelar
          </button>
          <button
            type="button"
            disabled={!canExport || isGenerating}
            onClick={() => onConfirmExport({ includeAgronomicCalibration, includeCippPreInspection, cippAnnexId: cippAnnex.annexId, includeEppoBalance, includeDriftAndWeather, includeNozzleCurve })}
            className="min-h-[48px] px-5 rounded-2xl bg-[#114037] hover:bg-[#1D734B] text-white font-black text-xs flex items-center gap-2 cursor-pointer touch-target disabled:opacity-50"
          >
            {isGenerating ? <CheckCircle2 className="w-4 h-4 animate-pulse" /> : <FileText className="w-4 h-4" />}
            <span>{isGenerating ? 'A gerar PDF…' : 'Emitir PDF Selecionado'}</span>
            {!isPro && <span className="px-1.5 py-0.5 rounded bg-[#3CA64C] text-white text-[9px] uppercase">Pro</span>}
          </button>
        </div>
      </div>
    </div>
  );
};
