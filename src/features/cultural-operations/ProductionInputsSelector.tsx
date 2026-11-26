// src/features/cultural-operations/ProductionInputsSelector.tsx
// Seletor de Fatores de Produção ligado à PPP DATERRA Smart Database (SIFITO DGAV vs. Bioproteção) (<= 175 LOC)

import React, { useMemo, useState } from 'react';
import { FlaskConical, Plus, Trash2 } from 'lucide-react';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown.tsx';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData.ts';
import { usePppCatalogo } from '../ppp-consulta/usePppCatalogo.ts';
import {
  PRODUCTION_INPUT_CATALOG_LABELS,
  PRODUCTION_INPUTS_SECTION_TITLE,
  createEmptyProductionInputEntry,
  type ProductionInputCatalogSource,
  type ProductionInputEntry
} from './production-inputs.types.ts';

export interface ProductionInputsSelectorProps {
  entries: ProductionInputEntry[];
  onChange: (next: ProductionInputEntry[]) => void;
}

export const ProductionInputsSelector: React.FC<ProductionInputsSelectorProps> = ({ entries, onChange }) => {
  const ppp = usePppCatalogo();
  const [selectedApv, setSelectedApv] = useState('');

  const activeSource: ProductionInputCatalogSource =
    ppp.catalogoModo === 'BIOPROTECAO' ? 'BIOPROTECAO_BASE_BIOESTIMULACAO' : 'SIFITO_DGAV';

  const productOptions = useMemo<CatalogSelectOption[]>(
    () =>
      ppp.produtosCatalogo.slice(0, 400).map((p) => ({
        id: p.apv_acm,
        label: `${p.nome_comercial} (${p.apv_acm})`,
        code: p.apv_acm
      })),
    [ppp.produtosCatalogo]
  );

  const handleAddFromCatalog = () => {
    if (!selectedApv) return;
    const prod = ppp.produtosCatalogo.find((p) => p.apv_acm === selectedApv);
    if (!prod) return;
    const presc = ppp.prescricoesAtivas.find((pr) => pr.apv_acm === prod.apv_acm);
    const substancias = prod.substancias_ativas.map((s) => s.substancia.nome_comum_iso).filter(Boolean).join(' + ');
    const base = createEmptyProductionInputEntry(activeSource);
    const entry: ProductionInputEntry = {
      ...base,
      nomeComercial: prod.nome_comercial,
      numeroAutorizacao: prod.apv_acm,
      substanciaAtiva: substancias || prod.nome_comercial,
      doseAplicada: presc?.dose_solo_ga_max ?? presc?.dose_solo_ga_min ?? null,
      unidadeDose: presc?.unidade_ga || 'L/ha',
      volumeCaldaLHa: presc?.volume_calda_max_l_ha ?? presc?.volume_calda_min_l_ha ?? null,
      intervaloSegurancaDias: presc?.intervalo_seguranca_dias ?? null,
      restricaoZonaTampaoM: presc?.zona_tampao_spe3_metros ?? null
    };
    onChange([...entries, entry]);
    setSelectedApv('');
  };

  const updateEntry = (id: string, patch: Partial<ProductionInputEntry>) => {
    onChange(entries.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  return (
    <div className="space-y-3 pt-3 border-t border-slate-200">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-black uppercase tracking-wider text-[#114037] flex items-center gap-1.5">
          <FlaskConical className="w-4 h-4 text-[#1D734B]" />
          <span>{PRODUCTION_INPUTS_SECTION_TITLE}</span>
        </span>
        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
          <button
            type="button"
            onClick={() => { ppp.setCatalogoModo('SIFITO'); setSelectedApv(''); }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${ppp.catalogoModo === 'SIFITO' ? 'bg-[#114037] text-white' : 'text-slate-600'}`}
          >
            SIFITO DGAV ({ppp.catalogoCounts.sifito})
          </button>
          <button
            type="button"
            onClick={() => { ppp.setCatalogoModo('BIOPROTECAO'); setSelectedApv(''); }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${ppp.catalogoModo === 'BIOPROTECAO' ? 'bg-[#114037] text-white' : 'text-slate-600'}`}
          >
            Bioproteção & Base ({ppp.catalogoCounts.bioprotecao})
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
        <div className="flex-1">
          <SearchableRoundedDropdown
            label="Pesquisar na PPP DATERRA Smart Database"
            placeholder={ppp.isLoading ? 'A carregar catálogo offline…' : 'Pesquisar por nome comercial ou AV/APV…'}
            value={productOptions.find((o) => o.id === selectedApv)?.label ?? ''}
            selectedId={selectedApv}
            options={productOptions}
            usePortal
            onSelectOption={(o) => setSelectedApv(o.id)}
          />
        </div>
        <button
          type="button"
          disabled={!selectedApv}
          onClick={handleAddFromCatalog}
          className="min-h-[48px] px-4 rounded-xl bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer touch-target disabled:opacity-40 shrink-0"
        >
          <Plus className="w-4 h-4" /><span>Adicionar</span>
        </button>
      </div>

      {entries.length === 0 ? (
        <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-3">
          Nenhum fator de produção adicionado. Selecione um ou mais produtos do catálogo SIFITO DGAV ou Bioproteção.
        </p>
      ) : (
        <div className="space-y-2.5">
          {entries.map((entry) => (
            <div key={entry.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D734B] block">
                    {PRODUCTION_INPUT_CATALOG_LABELS[entry.catalogSource]} · {entry.numeroAutorizacao}
                  </span>
                  <strong className="text-xs font-black text-[#114037] block truncate">{entry.nomeComercial}</strong>
                  <span className="text-[11px] text-slate-600 block truncate">Substância ativa: {entry.substanciaAtiva}</span>
                </div>
                <button type="button" onClick={() => onChange(entries.filter((x) => x.id !== entry.id))} aria-label="Remover fator de produção" className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] font-bold text-slate-600">
                <label className="block">Dose ({entry.unidadeDose})<input type="number" step="0.01" min="0" value={entry.doseAplicada ?? ''} onChange={(e) => updateEntry(entry.id, { doseAplicada: e.target.value ? Number(e.target.value) : null })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-900" /></label>
                <label className="block">Calda (L/ha)<input type="number" step="1" min="0" value={entry.volumeCaldaLHa ?? ''} onChange={(e) => updateEntry(entry.id, { volumeCaldaLHa: e.target.value ? Number(e.target.value) : null })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-900" /></label>
                <label className="block">IS (dias)<input type="number" step="1" min="0" value={entry.intervaloSegurancaDias ?? ''} onChange={(e) => updateEntry(entry.id, { intervaloSegurancaDias: e.target.value ? Number(e.target.value) : null })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-900" /></label>
                <label className="block">Zona Tampão (m)<input type="number" step="1" min="0" value={entry.restricaoZonaTampaoM ?? ''} onChange={(e) => updateEntry(entry.id, { restricaoZonaTampaoM: e.target.value ? Number(e.target.value) : null })} className="mt-0.5 w-full min-h-[36px] px-2 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-900" /></label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
