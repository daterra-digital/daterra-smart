// src/features/compliance-reports/ComplianceReportModals.tsx
// Modais de Pré-Visualização de Rascunho (Marca de Água), Confirmação Identity Lock e Revisão Rev. 1 (<= 175 LOC)

import React, { useState } from 'react';
import { FileText, Lock, ShieldCheck, X } from 'lucide-react';
import {
  COMPLIANCE_FINALITY_LABELS,
  COMPLIANCE_MOMENT_LABELS,
  COMPLIANCE_SECTION_LABELS,
  type ComplianceIdentityLock,
  type ComplianceReportMoment,
  type ComplianceReportRecord,
  type ComplianceSectionKey
} from './compliance-reports.types.ts';

export interface DraftPreviewModalProps {
  isOpen: boolean;
  moment: ComplianceReportMoment;
  identityLock: ComplianceIdentityLock;
  selectedSections: ComplianceSectionKey[];
  includeAccessoryTechReport: boolean;
  completenessPct: number;
  onClose: () => void;
}

export const ComplianceDraftPreviewModal: React.FC<DraftPreviewModalProps> = ({
  isOpen, moment, identityLock, selectedSections, includeAccessoryTechReport, completenessPct, onClose
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in" role="dialog" aria-modal="true">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] relative">
        <div className="p-4 bg-amber-100 border-b border-amber-300 text-amber-950 flex items-center justify-between gap-2">
          <span className="text-xs font-black uppercase tracking-wider">RASCUNHO DE ECRÃ · MARCA DE ÁGUA · 0 CRÉDITOS CONSUMIDOS</span>
          <button type="button" onClick={onClose} aria-label="Fechar" className="min-h-[36px] min-w-[36px] rounded-xl bg-white/80 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-6 space-y-4 overflow-y-auto relative">
          <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.07]">
            <span className="text-5xl font-black uppercase tracking-widest text-slate-900 -rotate-12">RASCUNHO · SEM VALOR OFICIAL</span>
          </div>
          <div className="relative z-10 space-y-4">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#1D734B] block">{COMPLIANCE_MOMENT_LABELS[moment]}</span>
              <h3 className="text-lg font-black text-[#114037]">{COMPLIANCE_FINALITY_LABELS[identityLock.finality]}</h3>
              <p className="text-xs text-slate-500">Completude regulamentar atual: <strong className="font-mono">{completenessPct}%</strong></p>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div><dt className="text-[10px] uppercase font-bold text-slate-400">Entidade / NIF</dt><dd className="font-bold text-slate-900">{identityLock.entityName || '—'} · NIF {identityLock.nif || 'Não indicado'}</dd></div>
              <div><dt className="text-[10px] uppercase font-bold text-slate-400">Parcela / iSIP</dt><dd className="font-bold text-slate-900">{identityLock.cropId || '—'} · iSIP {identityLock.parcelarioIsip || '—'}</dd></div>
              <div><dt className="text-[10px] uppercase font-bold text-slate-400">Equipamento / Série</dt><dd className="font-bold text-slate-900">{identityLock.equipmentId || '—'} · {identityLock.serialOrPlate || '—'}</dd></div>
              <div><dt className="text-[10px] uppercase font-bold text-slate-400">Relatório Técnico Acessório</dt><dd className="font-bold text-slate-900">{includeAccessoryTechReport ? 'Incluído' : 'Não incluído'}</dd></div>
            </dl>
            <div className="space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">Secções Selecionadas ({selectedSections.length})</span>
              <div className="flex flex-wrap gap-1.5">
                {selectedSections.map((s) => (
                  <span key={s} className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-[#114037]">{COMPLIANCE_SECTION_LABELS[s]}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button type="button" onClick={onClose} className="min-h-[44px] px-5 rounded-xl bg-[#114037] text-white font-bold text-xs cursor-pointer touch-target">Fechar Pré-Visualização</button>
        </div>
      </div>
    </div>
  );
};

export interface IssueConfirmModalProps {
  isOpen: boolean;
  identityLock: ComplianceIdentityLock;
  isIssuing: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const ComplianceIssueConfirmModal: React.FC<IssueConfirmModalProps> = ({
  isOpen, identityLock, isIssuing, onClose, onConfirm
}) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in" role="dialog" aria-modal="true">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 bg-[#114037] text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2"><Lock className="w-5 h-5 text-[#3CA64C]" /><h3 className="text-base font-black">Confirmar Emissão Oficial (Identity Lock)</h3></div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5 space-y-3 text-xs text-slate-700">
          <p className="font-semibold">Esta emissão consome <strong>1 relatório da sua quota anual</strong> e bloqueia os campos nucleares abaixo com selo criptográfico SHA-256:</p>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 font-mono text-[11px]">
            <div><strong>NIF:</strong> {identityLock.nif}</div>
            <div><strong>Entidade:</strong> {identityLock.entityName}</div>
            <div><strong>Parcela / iSIP:</strong> {identityLock.cropId} ({identityLock.parcelarioIsip || 'sem iSIP'})</div>
            <div><strong>Equipamento / Série:</strong> {identityLock.equipmentId} ({identityLock.serialOrPlate || 'sem série'})</div>
            <div><strong>Finalidade:</strong> {COMPLIANCE_FINALITY_LABELS[identityLock.finality]}</div>
          </div>
          <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2.5 font-semibold">
            Terá direito a <strong>1 única revisão (Rev. 1) nos 60 minutos seguintes</strong> apenas em campos não-nucleares. Re-downloads deste relatório são sempre gratuitos.
          </p>
        </div>
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-[48px] px-4 rounded-2xl bg-white border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer touch-target">Cancelar</button>
          <button type="button" disabled={isIssuing} onClick={onConfirm} className="min-h-[48px] px-5 rounded-2xl bg-[#3CA64C] hover:bg-[#329040] text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer touch-target disabled:opacity-50">
            <ShieldCheck className="w-4 h-4" /><span>{isIssuing ? 'A emitir…' : 'Emitir e Selar (SHA-256)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export interface RevisionModalProps {
  report: ComplianceReportRecord | null;
  onClose: () => void;
  onConfirmRevision: (notes: string) => Promise<void>;
}

export const ComplianceRevisionModal: React.FC<RevisionModalProps> = ({ report, onClose, onConfirmRevision }) => {
  const [notes, setNotes] = useState(report?.notes ?? '');
  const [busy, setBusy] = useState(false);
  if (!report) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in" role="dialog" aria-modal="true">
      <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 bg-[#114037] text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2"><FileText className="w-4 h-4 text-[#3CA64C]" /><h3 className="text-sm font-black">Retificação Única (Rev. 1) · {report.reportRef}</h3></div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="min-h-[36px] min-w-[36px] rounded-xl bg-white/10 flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5 space-y-3">
          <p className="text-[11px] text-slate-600 font-semibold">Os campos de identidade (NIF, Parcela/iSIP, Equipamento e Finalidade) permanecem bloqueados. Atualize apenas notas ou observações não-nucleares.</p>
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observações ou retificação técnica não-nuclear..." className="w-full p-3 rounded-xl border border-slate-300 bg-white text-xs font-medium text-slate-900 outline-none focus:border-[#114037]" />
        </div>
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-[44px] px-4 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer">Cancelar</button>
          <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await onConfirmRevision(notes); onClose(); } finally { setBusy(false); } }} className="min-h-[44px] px-4 rounded-xl bg-[#114037] text-white font-black text-xs cursor-pointer disabled:opacity-50">{busy ? 'A selar Rev. 1…' : 'Guardar Rev. 1'}</button>
        </div>
      </div>
    </div>
  );
};
