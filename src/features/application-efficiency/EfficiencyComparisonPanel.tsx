// src/features/application-efficiency/EfficiencyComparisonPanel.tsx
// Vista de Página Inteira: Painel Gráfico Comparativo (1 a 3 Modalidades) com Seletor Dinâmico de 6 Variáveis (<= 190 LOC)

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BarChart3, FileCheck2, Images } from 'lucide-react';
import type { ApplicationEfficiencyTestRecord } from './application-efficiency.types.ts';
import {
  COMPARE_SESSION_STORAGE_KEY,
  COMPARISON_METRICS,
  COMPARISON_SERIES_PALETTE,
  MAX_COMPARED_ASSAYS,
  type ComparisonMetricId,
  buildAirflowComparisonSeries,
  buildCanopyMirroredSeries,
  buildComparisonReportsUrl,
  buildComparisonSummary,
  getAssayDisplayLabel,
  getComparisonMetricDef
} from './efficiency-comparison.helper.ts';
import { CanopySilhouetteComparisonSvg } from './charts/CanopySilhouetteComparisonSvg.tsx';
import { EfficiencyBoxplotSvg } from './charts/EfficiencyBoxplotSvg.tsx';
import { AirflowAndNozzleMirroredSvg } from './charts/AirflowAndNozzleMirroredSvg.tsx';
import { HourlyWindWindowSvg } from './charts/HourlyWindWindowSvg.tsx';

export interface EfficiencyComparisonPanelProps {
  cropId: number | null;
  assays: readonly ApplicationEfficiencyTestRecord[];
  onBack: () => void;
}

export const EfficiencyComparisonPanel: React.FC<EfficiencyComparisonPanelProps> = ({
  cropId, assays, onBack
}) => {
  const navigate = useNavigate();
  const [metricId, setMetricId] = useState<ComparisonMetricId>('coberturaPct');

  const limited = useMemo(() => assays.slice(0, MAX_COMPARED_ASSAYS), [assays]);
  const metric = useMemo(() => getComparisonMetricDef(metricId), [metricId]);
  const summaryRows = useMemo(() => buildComparisonSummary(limited, metricId), [limited, metricId]);
  const canopySeries = useMemo(() => buildCanopyMirroredSeries(limited, metricId), [limited, metricId]);
  const airflowData = useMemo(() => buildAirflowComparisonSeries(limited), [limited]);
  const assayLabels = useMemo(() => limited.map((a, i) => getAssayDisplayLabel(a, i)), [limited]);
  const hasAnyThumbnails = useMemo(
    () => limited.some((a) => a.collectors.some((c) => Boolean(c.overlayDataUrl))),
    [limited]
  );

  const handleSendToReports = () => {
    const ids = limited.map((a) => a.id).filter((id): id is number => typeof id === 'number');
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(COMPARE_SESSION_STORAGE_KEY, JSON.stringify(ids));
      }
    } catch {
      // Ignora erro de quota ou modo privado
    }
    navigate(buildComparisonReportsUrl(cropId, ids));
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho de página inteira */}
      <div className="flex items-center justify-between gap-3 flex-wrap bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#114037] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer touch-target shrink-0"
          >
            <ArrowLeft className="w-4 h-4" /><span>Voltar aos Ensaios</span>
          </button>
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#3CA64C] block">
              COMPARADOR MULTI-ENSAIO · ATÉ 3 MODALIDADES
            </span>
            <h3 className="text-sm sm:text-base font-black text-[#114037] inline-flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-[#1D734B] shrink-0" />
              <span>Painel Gráfico Comparativo ({limited.length} {limited.length === 1 ? 'modalidade' : 'modalidades'})</span>
            </h3>
          </div>
        </div>
      </div>

      {/* Legenda fixa de alto contraste dos ensaios selecionados */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {limited.map((a, idx) => {
          const pal = COMPARISON_SERIES_PALETTE[idx] ?? COMPARISON_SERIES_PALETTE[0];
          return (
            <div key={a.id ?? idx} className={`rounded-2xl border p-3 flex items-center gap-2.5 ${pal.badgeClass}`}>
              <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: pal.stroke }} />
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-wide block">{pal.slotLabel}</span>
                <strong className="text-xs font-black text-[#114037] block truncate">{getAssayDisplayLabel(a, idx)}</strong>
                <span className="text-[10px] font-mono opacity-85 block">
                  {a.dataEnsaio || a.createdAt.slice(0, 10)}{a.subBlockCode ? ` · ${a.subBlockCode}` : ''}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Seletor dinâmico das 6 variáveis (pills touch-friendly DATERRA) */}
      <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
          Variável Granulométrica &amp; Eficiência a Visualizar
        </span>
        <div className="flex flex-wrap gap-2">
          {COMPARISON_METRICS.map((m) => {
            const active = m.id === metricId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetricId(m.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer border ${
                  active
                    ? 'bg-[#114037] text-white border-[#114037] shadow-2xs'
                    : 'bg-slate-50 text-[#114037] border-slate-200 hover:bg-emerald-50 hover:border-emerald-300'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Motor Gráfico Vetorial SVG */}
      <CanopySilhouetteComparisonSvg series={canopySeries} metric={metric} assayLabels={assayLabels} />
      <EfficiencyBoxplotSvg rows={summaryRows} metric={metric} />
      <AirflowAndNozzleMirroredSvg data={airflowData} />
      <HourlyWindWindowSvg assays={limited} />

      {/* Mosaico Visual Comparativo WSP (quando existem imagens analisadas) */}
      {hasAnyThumbnails && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
          <h4 className="text-xs font-black text-[#114037] uppercase tracking-wide inline-flex items-center gap-1.5">
            <Images className="w-4 h-4 text-[#1D734B]" />Mosaico Visual Comparativo de Coletores (WSP)
          </h4>
          <div className="space-y-3">
            {limited.map((a, idx) => {
              const pal = COMPARISON_SERIES_PALETTE[idx] ?? COMPARISON_SERIES_PALETTE[0];
              const thumbs = a.collectors.filter((c) => Boolean(c.overlayDataUrl)).slice(0, 6);
              if (thumbs.length === 0) return null;
              return (
                <div key={a.id ?? idx} className="space-y-1.5">
                  <span className="text-[11px] font-black inline-flex items-center gap-1.5" style={{ color: pal.stroke }}>
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: pal.stroke }} />
                    {getAssayDisplayLabel(a, idx)}
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {thumbs.map((c) => (
                      <div key={c.index} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 text-center">
                        <img src={c.overlayDataUrl!} alt={`Coletor ${c.positionCode ?? c.index}`} className="w-full h-16 object-cover" />
                        <span className="text-[9.5px] font-mono font-bold text-[#114037] block py-1">
                          #{c.index} · {c.coberturaPct.toFixed(1).replace('.', ',')}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Encaminhamento exclusivo para Relatórios & Conformidade (zero exportação PDF local) */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
        <p className="text-xs font-semibold text-slate-600">
          A emissão de relatórios PDF oficiais (individuais ou comparativos) está centralizada em <strong>Exploração Agrícola &gt; Relatórios &amp; Conformidade</strong>.
        </p>
        <button
          type="button"
          onClick={handleSendToReports}
          className="min-h-[48px] px-4 rounded-2xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-black inline-flex items-center gap-2 cursor-pointer touch-target shrink-0"
        >
          <FileCheck2 className="w-4 h-4 text-[#3CA64C]" />
          <span>Enviar Comparação para Relatórios &amp; Conformidade</span>
        </button>
      </div>
    </div>
  );
};
