// src/features/compliance-reports/EfficiencyComparisonPdfCard.tsx
// Cartão em "Relatórios & Conformidade" para compareIds + seleção 1-3 ensaios + 3 Estilos PDF 100% Offline (<= 180 LOC)

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Download, FileBarChart2, X } from 'lucide-react';
import type { ApplicationEfficiencyTestRecord } from '../application-efficiency/application-efficiency.types.ts';
import {
  COMPARISON_METRICS, COMPARISON_SERIES_PALETTE, MAX_COMPARED_ASSAYS, type ComparisonMetricId,
  getAssayDisplayLabel, toggleAssayComparisonSelection
} from '../application-efficiency/efficiency-comparison.helper.ts';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown.tsx';
import { downloadEfficiencyComparisonPdf } from '../../services/pdf/efficiency-report/efficiency-pdf-builder.generator.ts';
import {
  EFFICIENCY_PDF_STYLES, type EfficiencyPdfStyleId,
  evaluateAssaysIso16122Verdict, parseCompareIdsFromParams, resolveSelectedComparisonAssays
} from './efficiency-pdf-selection.helper.ts';

export interface EfficiencyComparisonPdfCardProps {
  efficiencyTests: readonly ApplicationEfficiencyTestRecord[];
  entityName: string; nif: string; parcelName: string; equipmentName: string; calibrationSummary: string;
  brandingEnabled: boolean; brandingSubtitle: string;
  notifySaved: (msg: string) => void;
  failValidation: (errors: Record<string, string>, msg: string) => void;
}

const getStorage = () => (typeof window !== 'undefined' ? window.sessionStorage : null);

export const EfficiencyComparisonPdfCard: React.FC<EfficiencyComparisonPdfCardProps> = ({
  efficiencyTests, entityName, nif, parcelName, equipmentName, calibrationSummary,
  brandingEnabled, brandingSubtitle, notifySaved, failValidation
}) => {
  const [searchParams] = useSearchParams();
  const [selectedIds, setSelectedIds] = useState<number[]>(() => parseCompareIdsFromParams(searchParams, getStorage()));
  const [styleId, setStyleId] = useState<EfficiencyPdfStyleId>('tecnico_demonstrativo');
  const [metricId, setMetricId] = useState<ComparisonMetricId>('coberturaPct');
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    const fromParams = parseCompareIdsFromParams(searchParams, getStorage());
    if (fromParams.length > 0) setSelectedIds(fromParams);
    else if (selectedIds.length === 0 && efficiencyTests.length > 0 && typeof efficiencyTests[0].id === 'number') setSelectedIds([efficiencyTests[0].id]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, efficiencyTests.length]);

  const selectedAssays = useMemo(() => resolveSelectedComparisonAssays(efficiencyTests, selectedIds), [efficiencyTests, selectedIds]);
  const isoVerdict = useMemo(() => (selectedAssays.length > 0 ? evaluateAssaysIso16122Verdict(selectedAssays) : null), [selectedAssays]);
  const availableOptions = useMemo(() => efficiencyTests
    .filter((t): t is ApplicationEfficiencyTestRecord & { id: number } => typeof t.id === 'number' && !selectedIds.includes(t.id))
    .map((t, idx) => ({
      id: String(t.id),
      label: `${getAssayDisplayLabel(t, idx)} (${t.dataEnsaio || t.createdAt.slice(0, 10)} · ${t.summary.mediaCoberturaPct.toFixed(1).replace('.', ',')}%)`
    })), [efficiencyTests, selectedIds]);

  const handleAddAssay = (idStr: string) => {
    const id = Number(idStr);
    if (Number.isInteger(id) && id > 0) setSelectedIds((prev) => toggleAssayComparisonSelection(prev, id, MAX_COMPARED_ASSAYS));
  };

  const handleGeneratePdf = async () => {
    if (selectedAssays.length === 0) return failValidation({}, 'Selecione pelo menos 1 ensaio de eficiência para emitir o PDF.');
    setIsGenerating(true);
    try {
      const out = await downloadEfficiencyComparisonPdf({
        style: styleId, metricId, issuedAt: new Date(),
        entityName, nif, parcelName, equipmentName, calibrationSummary, brandingEnabled, brandingSubtitle, assays: selectedAssays
      });
      notifySaved(`PDF de Eficiência gerado 100% offline (${out.fileName} · ${out.pageCount} pág.).`);
    } catch (err) {
      failValidation({}, err instanceof Error ? err.message : 'Erro ao gerar PDF de eficiência.');
    } finally { setIsGenerating(false); }
  };

  return (
    <section className="bg-white p-5 rounded-3xl border border-slate-200 shadow-soft space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 flex-wrap">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-[#3CA64C] block">EFICIÊNCIA DA APLICAÇÃO · 3 ESTILOS PDF 100% OFFLINE</span>
          <h2 className="text-sm sm:text-base font-black text-[#114037] flex items-center gap-2">
            <FileBarChart2 className="w-5 h-5 text-[#1D734B]" />Gerador de Relatórios de Eficiência &amp; Comparação (1 a 3 Ensaios)
          </h2>
        </div>
        <span className="text-xs font-mono font-bold text-[#1D734B] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
          {selectedAssays.length}/{MAX_COMPARED_ASSAYS} selecionado(s)
        </span>
      </div>

      <div className="space-y-2.5">
        {efficiencyTests.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
            Ainda sem ensaios de eficiência gravados. Registe um ensaio em <strong>Monitorização da Cultura &gt; Eficiência da Aplicação</strong>.
          </p>
        ) : (
          <>
            {selectedAssays.length < MAX_COMPARED_ASSAYS && availableOptions.length > 0 && (
              <SearchableRoundedDropdown
                label={`Adicionar Ensaio / Modalidade (${selectedAssays.length}/${MAX_COMPARED_ASSAYS})`}
                value="Selecionar ensaio guardado…" selectedId="" options={availableOptions} usePortal
                onSelectOption={(opt) => handleAddAssay(opt.id)}
              />
            )}
            <div className="flex flex-wrap gap-2">
              {selectedAssays.map((a, idx) => {
                const pal = COMPARISON_SERIES_PALETTE[idx] ?? COMPARISON_SERIES_PALETTE[0];
                return (
                  <span key={a.id ?? idx} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-extrabold ${pal.badgeClass}`}>
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pal.stroke }} />
                    <span>{pal.shortTag} · {getAssayDisplayLabel(a, idx)}</span>
                    {typeof a.id === 'number' && (
                      <button type="button" onClick={() => setSelectedIds((p) => p.filter((x) => x !== a.id))} aria-label="Remover ensaio" className="p-0.5 rounded hover:bg-black/5 cursor-pointer">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {EFFICIENCY_PDF_STYLES.map((st) => {
          const active = st.id === styleId;
          return (
            <button key={st.id} type="button" onClick={() => setStyleId(st.id)} className={`text-left p-3.5 rounded-2xl border transition cursor-pointer space-y-1 ${active ? 'bg-emerald-50/90 border-[#114037] ring-1 ring-[#114037]/25' : 'bg-slate-50/70 border-slate-200 hover:border-emerald-300'}`}>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#1D734B] block">{st.indexLabel} · {st.audienceTag}</span>
              <strong className="text-xs font-black text-[#114037] block">{st.title}</strong>
              <p className="text-[11px] text-slate-600 leading-snug">{st.descriptionPt}</p>
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">Variável em Destaque nos Quartis &amp; Gráficos</span>
        <div className="flex flex-wrap gap-1.5">
          {COMPARISON_METRICS.map((m) => (
            <button key={m.id} type="button" onClick={() => setMetricId(m.id)} className={`min-h-[38px] px-2.5 py-1 rounded-xl text-[11px] font-extrabold border cursor-pointer ${m.id === metricId ? 'bg-[#114037] text-white border-[#114037]' : 'bg-white text-[#114037] border-slate-200 hover:bg-emerald-50'}`}>
              {m.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {isoVerdict && (
        <div className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${isoVerdict.compliant ? 'bg-emerald-50 border-emerald-200 text-[#114037]' : 'bg-rose-50 border-rose-300 text-rose-900'}`}>
          {isoVerdict.compliant ? <CheckCircle2 className="w-4 h-4 text-[#3CA64C] shrink-0" /> : <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />}
          <span>{isoVerdict.headlinePt}</span>
        </div>
      )}

      <div className="flex justify-end pt-2 border-t border-slate-100">
        <button type="button" disabled={isGenerating || selectedAssays.length === 0} onClick={handleGeneratePdf} className="min-h-[48px] px-5 rounded-2xl bg-[#114037] hover:bg-[#1D734B] text-white font-black text-xs inline-flex items-center gap-2 cursor-pointer touch-target disabled:opacity-45">
          <Download className="w-4 h-4 text-[#3CA64C]" />
          <span>{isGenerating ? 'A gerar PDF vetorial offline…' : 'Descarregar PDF de Eficiência (100% Offline)'}</span>
        </button>
      </div>
    </section>
  );
};
