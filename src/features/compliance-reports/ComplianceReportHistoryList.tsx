// src/features/compliance-reports/ComplianceReportHistoryList.tsx
// Histórico Imutável de Relatórios Emitidos com contagem decrescente de 60 min (Rev. 1) e re-download gratuito (<= 115 LOC)

import React from 'react';
import { Clock, Download, Edit3, ShieldCheck } from 'lucide-react';
import {
  COMPLIANCE_FINALITY_LABELS,
  COMPLIANCE_MOMENT_LABELS,
  type ComplianceReportRecord
} from './compliance-reports.types.ts';
import { getRevisionRemainingMinutes } from './report-quota.service.ts';

export interface ComplianceReportHistoryListProps {
  reports: readonly ComplianceReportRecord[];
  nowMs: number;
  onStartRevision: (report: ComplianceReportRecord) => void;
  onDownloadSnapshot: (report: ComplianceReportRecord) => void;
}

export const ComplianceReportHistoryList: React.FC<ComplianceReportHistoryListProps> = ({
  reports,
  nowMs,
  onStartRevision,
  onDownloadSnapshot
}) => {
  if (reports.length === 0) {
    return (
      <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-soft text-xs text-slate-500">
        Ainda não existem relatórios oficiais emitidos neste dispositivo. Utilize o configurador acima para pré-visualizar rascunhos ou emitir um relatório selado.
      </div>
    );
  }

  return (
    <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-soft space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <h3 className="text-xs font-black uppercase tracking-wider text-[#114037] flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#1D734B]" />
          <span>Histórico Imutável de Relatórios Emitidos ({reports.length})</span>
        </h3>
        <span className="text-[11px] font-semibold text-slate-500">Re-downloads gratuitos · Selo SHA-256</span>
      </div>

      <div className="space-y-2.5">
        {reports.map((rep) => {
          const remMin = getRevisionRemainingMinutes(rep, nowMs);
          const canRevise = rep.status === 'issued' && rep.revisionCount === 0 && remMin > 0;
          return (
            <div key={rep.id ?? rep.reportRef} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-black text-[#114037] font-mono">{rep.reportRef}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${rep.status === 'revised' ? 'bg-blue-100 text-blue-900' : 'bg-emerald-100 text-[#114037]'}`}>
                    {rep.status === 'revised' ? 'Rev. 1 Selada' : 'Emitido Oficial'}
                  </span>
                  {canRevise ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-950 text-[10px] font-black font-mono">
                      <Clock className="w-3 h-3" /> {remMin} min p/ Rev. 1
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold">Imutável</span>
                  )}
                </div>
                <p className="text-xs font-bold text-slate-800 truncate">
                  {COMPLIANCE_FINALITY_LABELS[rep.finality]} · <span className="font-medium text-slate-600">{COMPLIANCE_MOMENT_LABELS[rep.moment]}</span>
                </p>
                <p className="text-[11px] text-slate-500 font-mono truncate">
                  NIF {rep.identityLock.nif} · {new Date(rep.issuedAt).toLocaleString('pt-PT')} · SHA-256: {rep.hashSha256.slice(0, 16)}…
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {canRevise && (
                  <button
                    type="button"
                    onClick={() => onStartRevision(rep)}
                    className="min-h-[40px] px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /><span>Retificar (Rev. 1)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDownloadSnapshot(rep)}
                  className="min-h-[40px] px-3 rounded-xl bg-white hover:bg-emerald-50 border border-slate-300 text-[#114037] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#1D734B]" /><span>Re-download Gratuito</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
