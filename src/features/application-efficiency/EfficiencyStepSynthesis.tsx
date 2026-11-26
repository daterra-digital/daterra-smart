// src/features/application-efficiency/EfficiencyStepSynthesis.tsx
// Passo 4 do Estúdio Eficiência da Aplicação: Mosaico Visual de Coletores, Conclusões Técnicas & Encaminhamento (<= 135 LOC)

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, FileCheck2, Images, Save } from 'lucide-react';
import type { ApplicationEfficiencyCollector, ApplicationEfficiencySummary } from './application-efficiency.types.ts';
import type { SprayEfficiencyDiagnostic } from './equipment-spray-protocol.library.ts';

export interface EfficiencyStepSynthesisProps {
  cropId: number | null;
  assayTitle: string;
  collectors: readonly ApplicationEfficiencyCollector[];
  summary: ApplicationEfficiencySummary;
  diagnostic: SprayEfficiencyDiagnostic;
  technicalConclusionsPt: string;
  isSaving: boolean;
  onChangeConclusions: (text: string) => void;
  onSave: () => void;
}

export const EfficiencyStepSynthesis: React.FC<EfficiencyStepSynthesisProps> = ({
  cropId, assayTitle, collectors, summary, diagnostic, technicalConclusionsPt, isSaving, onChangeConclusions, onSave
}) => {
  const navigate = useNavigate();
  const reportsUrl = cropId ? `/definicoes?tab=relatorios&cropId=${cropId}` : '/definicoes?tab=relatorios';
  const filled = collectors.filter((c) => c.analyzed || c.coberturaPct > 0 || c.densidadeGotasCm2 > 0);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-[#114037] text-white grid grid-cols-3 gap-3 text-center">
        <div>
          <span className="text-[10px] text-emerald-200 uppercase font-bold block">1. Cobertura Média (%)</span>
          <strong className="text-lg font-mono tabular-nums">{summary.mediaCoberturaPct.toFixed(1).replace('.', ',')}%</strong>
        </div>
        <div>
          <span className="text-[10px] text-emerald-200 uppercase font-bold block">2. Densidade Média (gotas/cm²)</span>
          <strong className="text-lg font-mono tabular-nums">{Math.round(summary.mediaDensidadeGotasCm2)} imp/cm²</strong>
        </div>
        <div>
          <span className="text-[10px] text-emerald-200 uppercase font-bold block">3. Uniformidade / CV (%)</span>
          <strong className="text-lg font-mono tabular-nums">{summary.cvCoberturaPct.toFixed(1).replace('.', ',')}%</strong>
        </div>
      </div>

      <div className={`p-3.5 rounded-2xl border text-xs space-y-1 ${diagnostic.status === 'otimo' ? 'bg-emerald-50 border-emerald-200 text-[#114037]' : diagnostic.status === 'critico' ? 'bg-rose-50 border-rose-300 text-rose-900' : 'bg-amber-50 border-amber-300 text-amber-950'}`}>
        <strong className="flex items-center gap-1.5 font-black">
          {diagnostic.status === 'otimo' ? <CheckCircle2 className="w-4 h-4 text-[#3CA64C] shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          {assayTitle ? `${assayTitle} — ` : ''}{diagnostic.headlinePt}
        </strong>
        {diagnostic.findings.map((f) => <p key={f.code} className="text-[11px] font-semibold">{f.messagePt}</p>)}
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
        <span className="text-xs font-black text-[#114037] inline-flex items-center gap-1.5">
          <Images className="w-4 h-4 text-[#1D734B]" />Mosaico Visual dos Coletores Analisados ({filled.length}/{collectors.length})
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {collectors.map((c) => {
            const code = c.positionCode ?? String(c.index).padStart(2, '0');
            const isDrift = code === 'D1E' || code === 'D1D';
            const hasData = c.analyzed || c.coberturaPct > 0 || c.densidadeGotasCm2 > 0;
            return (
              <div key={c.index} className={`rounded-xl border overflow-hidden bg-white flex flex-col ${isDrift ? 'border-amber-300' : hasData ? 'border-emerald-200' : 'border-slate-200 opacity-65'}`}>
                {c.overlayDataUrl ? (
                  <img src={c.overlayDataUrl} alt={`Coletor ${code}`} className="w-full h-20 object-cover bg-slate-100" />
                ) : (
                  <div className="w-full h-20 bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-400">
                    {hasData ? 'Registo Manual' : 'Sem leitura'}
                  </div>
                )}
                <div className="p-1.5 text-center space-y-0.5">
                  <span className="text-[10px] font-mono font-black text-[#114037] block">{isDrift ? code : `#${c.index}`}</span>
                  <span className="text-[10px] font-mono font-bold text-slate-700 block">
                    {hasData ? `${c.coberturaPct.toFixed(1).replace('.', ',')}% · ${Math.round(c.densidadeGotasCm2)} imp/cm²` : '—'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <label className="block space-y-1.5">
        <span className="text-xs font-black text-[#114037] block">Observações &amp; Recomendações Técnicas do Ensaio</span>
        <textarea
          rows={3}
          value={technicalConclusionsPt}
          onChange={(e) => onChangeConclusions(e.target.value)}
          placeholder="Ex.: Redução da TDF de 540 para 460 RPM melhorou a penetração no interior da copa (#4–#6, #10–#12) e reduziu perdas em D1E/D1D..."
          className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs font-medium text-slate-900 outline-none focus:border-[#114037]"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
        <button type="button" onClick={() => navigate(reportsUrl)} className="min-h-[46px] px-4 rounded-2xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer touch-target">
          <FileCheck2 className="w-4 h-4 text-[#3CA64C]" /><span>Emitir PDF em Relatórios &amp; Conformidade</span>
        </button>
        <button type="button" disabled={isSaving} onClick={onSave} className="min-h-[46px] px-5 rounded-2xl bg-[#3CA64C] hover:bg-[#329040] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer touch-target disabled:opacity-50">
          <Save className="w-4 h-4" /><span>{isSaving ? 'A guardar ensaio…' : 'Guardar Ensaio no Histórico'}</span>
        </button>
      </div>
    </div>
  );
};
