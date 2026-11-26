// src/features/application-efficiency/ApplicationEfficiencyTab.tsx
// Separador 3: Vista de 1.º Plano em Cartões Resumo (3 KPIs + Comparador 1-3 Modalidades) -> Estúdio 4 Passos / Painel Gráfico (<= 165 LOC)

import React, { useMemo, useState } from 'react';
import { BarChart3, CheckSquare, Droplets, Pencil, Plus, Square, Trash2, X } from 'lucide-react';
import type { CultureSubBlock } from '../../db/types.ts';
import type { FieldInspectionRecord } from '../field-inspections/field-inspection.types.ts';
import type { ApplicationEfficiencyTestRecord } from './application-efficiency.types.ts';
import { computeSecondaryCardMetrics } from './application-efficiency.service.ts';
import {
  COMPARISON_SERIES_PALETTE,
  MAX_COMPARED_ASSAYS,
  toggleAssayComparisonSelection
} from './efficiency-comparison.helper.ts';
import { ApplicationEfficiencyInlineEditor } from './ApplicationEfficiencyInlineEditor.tsx';
import { EfficiencyComparisonPanel } from './EfficiencyComparisonPanel.tsx';

export interface ApplicationEfficiencyTabProps {
  uid: string;
  cropId: number | null;
  cropName: string;
  subBlocks?: readonly CultureSubBlock[];
  inspections?: readonly FieldInspectionRecord[];
  tests: readonly ApplicationEfficiencyTestRecord[];
  onSaveTest: (record: ApplicationEfficiencyTestRecord) => Promise<void>;
  onDeleteTest: (id?: number) => Promise<void>;
}

const fmt = (n: number | null | undefined, dec = 1): string =>
  typeof n === 'number' && Number.isFinite(n) ? n.toFixed(dec).replace('.', ',') : '—';

export const ApplicationEfficiencyTab: React.FC<ApplicationEfficiencyTabProps> = ({
  uid, cropId, cropName, subBlocks = [], inspections = [], tests, onSaveTest, onDeleteTest
}) => {
  const [studioMode, setStudioMode] = useState<'list' | 'new' | 'edit' | 'compare'>('list');
  const [editingTest, setEditingTest] = useState<ApplicationEfficiencyTestRecord | null>(null);
  const [selectedCompareIds, setSelectedCompareIds] = useState<number[]>([]);

  const selectedAssays = useMemo(
    () => selectedCompareIds
      .map((id) => tests.find((t) => t.id === id))
      .filter((t): t is ApplicationEfficiencyTestRecord => Boolean(t)),
    [selectedCompareIds, tests]
  );

  if (studioMode === 'compare' && selectedAssays.length > 0) {
    return (
      <EfficiencyComparisonPanel
        cropId={cropId}
        assays={selectedAssays}
        onBack={() => setStudioMode('list')}
      />
    );
  }

  if (studioMode === 'new' || studioMode === 'edit') {
    return (
      <ApplicationEfficiencyInlineEditor
        key={editingTest?.id ?? 'new-assay'}
        uid={uid} cropId={cropId} cropName={cropName}
        subBlocks={subBlocks} inspections={inspections}
        initialRecord={studioMode === 'edit' ? editingTest : null}
        onCancel={() => { setStudioMode('list'); setEditingTest(null); }}
        onSave={async (rec) => { await onSaveTest(rec); setStudioMode('list'); setEditingTest(null); }}
      />
    );
  }

  const handleToggleCompare = (id?: number) => {
    if (typeof id !== 'number') return;
    setSelectedCompareIds((prev) => toggleAssayComparisonSelection(prev, id, MAX_COMPARED_ASSAYS));
  };

  const handleDelete = (id?: number) => {
    if (typeof id === 'number') setSelectedCompareIds((prev) => prev.filter((x) => x !== id));
    void onDeleteTest(id);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-[#3CA64C] block">CONTROLO DE EFICIÊNCIA · PÁGINA INTEIRA</span>
          <h3 className="text-sm sm:text-base font-black text-[#114037]">Ensaios de Eficiência da Aplicação ({tests.length})</h3>
        </div>
        <button type="button" disabled={!uid} onClick={() => { setEditingTest(null); setStudioMode('new'); }} className="min-h-[44px] px-4 rounded-xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer touch-target disabled:opacity-50">
          <Plus className="w-4 h-4 text-[#3CA64C]" /><span>Novo Ensaio de Coletores</span>
        </button>
      </div>

      {selectedAssays.length > 0 && (
        <div className="p-3 rounded-2xl bg-emerald-50/90 border border-emerald-200 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-black text-[#114037]">
              Selecionados para Comparação ({selectedAssays.length}/{MAX_COMPARED_ASSAYS}):
            </span>
            {selectedAssays.map((a, idx) => {
              const pal = COMPARISON_SERIES_PALETTE[idx] ?? COMPARISON_SERIES_PALETTE[0];
              return (
                <span key={a.id} className={`px-2 py-0.5 rounded-full text-[11px] font-black border ${pal.badgeClass}`}>
                  {pal.shortTag} · {a.assayTitle || a.cropName || `#${a.id}`}
                </span>
              );
            })}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setSelectedCompareIds([])} className="min-h-[40px] px-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-900 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
              <X className="w-3.5 h-3.5" /><span>Limpar</span>
            </button>
            <button type="button" onClick={() => setStudioMode('compare')} className="min-h-[44px] px-4 rounded-xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer touch-target">
              <BarChart3 className="w-4 h-4 text-[#3CA64C]" /><span>Abrir Painel Gráfico Comparativo</span>
            </button>
          </div>
        </div>
      )}

      {tests.length === 0 ? (
        <div className="py-10 text-center space-y-2 bg-slate-50/70 rounded-2xl border border-slate-200">
          <Droplets className="w-8 h-8 text-[#3CA64C] mx-auto" />
          <p className="text-sm font-extrabold text-[#114037]">Ainda sem ensaios de eficiência registados</p>
          <p className="text-xs text-slate-500">Crie um ensaio no Estúdio de 4 Passos com Análise Ótica HD (1800 px) e lote #1–#12 + D1E/D1D.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {tests.map((t) => {
            const sec = computeSecondaryCardMetrics(t);
            const compareIdx = typeof t.id === 'number' ? selectedCompareIds.indexOf(t.id) : -1;
            const isSelected = compareIdx >= 0;
            const pal = isSelected ? COMPARISON_SERIES_PALETTE[compareIdx] : null;
            const compareDisabled = !isSelected && selectedCompareIds.length >= MAX_COMPARED_ASSAYS;

            return (
              <article key={t.id} className={`rounded-2xl bg-white border p-4 shadow-2xs space-y-3 transition ${isSelected ? 'border-[#114037] ring-1 ring-[#114037]/20' : 'border-slate-200'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono font-bold text-[#1D734B] uppercase">
                      {t.campanha || t.createdAt.slice(0, 4)} · {t.dataEnsaio || t.createdAt.slice(0, 10)}{t.subBlockCode ? ` · ${t.subBlockCode}` : ''}
                    </span>
                    <h4 className="text-sm font-black text-[#114037] truncate">{t.assayTitle || t.cropName || cropName}</h4>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={compareDisabled || typeof t.id !== 'number'}
                      onClick={() => handleToggleCompare(t.id)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                        isSelected && pal ? pal.badgeClass : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      {isSelected ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                      <span>{isSelected && pal ? `Comparar (${pal.shortTag})` : 'Comparar'}</span>
                    </button>
                    <button type="button" onClick={() => { setEditingTest(t); setStudioMode('edit'); }} className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#114037] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer">
                      <Pencil className="w-3.5 h-3.5" /><span>Abrir / Editar</span>
                    </button>
                    <button type="button" onClick={() => handleDelete(t.id)} aria-label="Eliminar ensaio" className="p-1.5 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>

                {/* Vista de 1.º Plano: exclusivamente os 3 KPIs Globais */}
                <div className="p-3 rounded-2xl bg-[#114037] text-white grid grid-cols-3 gap-2 text-center">
                  <div>
                    <span className="text-[9px] text-emerald-200 uppercase font-bold block">1. Cobertura Média (%)</span>
                    <strong className="text-base font-mono tabular-nums">{fmt(t.summary.mediaCoberturaPct, 1)}%</strong>
                  </div>
                  <div>
                    <span className="text-[9px] text-emerald-200 uppercase font-bold block">2. Densidade Média (gotas/cm²)</span>
                    <strong className="text-base font-mono tabular-nums">{Math.round(t.summary.mediaDensidadeGotasCm2)} imp/cm²</strong>
                  </div>
                  <div>
                    <span className="text-[9px] text-emerald-200 uppercase font-bold block">3. Uniformidade / CV (%)</span>
                    <strong className="text-base font-mono tabular-nums">{fmt(t.summary.cvCoberturaPct, 1)}%</strong>
                  </div>
                </div>

                {/* Rodapé secundário: Volume Depositado (L/ha) e Fração Suscetível a Deriva (%) */}
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 bg-slate-50 rounded-xl px-3 py-2 border border-slate-100 font-semibold">
                  <span>Volume Depositado (L/ha): <strong className="font-mono text-[#114037]">{sec.avgVolumeLHa != null ? `${fmt(sec.avgVolumeLHa, 1)} L/ha` : '—'}</strong></span>
                  <span>Fração Suscetível a Deriva (%): <strong className="font-mono text-[#114037]">{sec.avgDriftPct != null ? `${fmt(sec.avgDriftPct, 1)}%` : '—'}</strong></span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
