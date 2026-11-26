import React, { useMemo } from 'react';
import { BookOpen, Bug, CheckCircle2, Layers, ShieldCheck, Sprout } from 'lucide-react';
import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import { ALL_OPTION_ID, type TaxonOption } from './ppp-cascade.helper';
import { resolverEmpresaDistribuidora, type EmpresaDistribuidora } from './ppp-distribuidores.helper';
import { getEstadoVisualSemantica } from './ppp-estado-visual.helper';
import { getInimigoCategoriaBadgeClass } from './ppp-inimigo-taxonomia.helper';
import { PppEstadoBadge } from './PppEstadoBadge';
import {
  PRINCIPIOS_PROTECAO_INTEGRADA,
  resolverCockpitCultura,
  resolverCockpitInimigo,
  resolverComparativoIntersecao,
} from './ppp-funnel-search.helper';
import type { GuiaTopicId } from './ppp-guia-topics';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';

interface PppFunnelCockpitCardProps {
  readonly selectedEppo: string;
  readonly selectedInimigo: string;
  readonly prescricoes: readonly PrescricaoFitofarmaceuticaSeed[];
  readonly produtos: readonly DimensaoIdentidadeProduto[];
  readonly culturasMap: ReadonlyMap<string, TaxonOption>;
  readonly inimigosMap: ReadonlyMap<string, TaxonOption>;
  readonly distribuidores: readonly EmpresaDistribuidora[];
  readonly onSelectCulturaInimigo: (eppo: string, inimigo: string) => void;
  readonly onSelectProduto: (apv: string) => void;
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
}

export const PppFunnelCockpitCard: React.FC<PppFunnelCockpitCardProps> = ({
  selectedEppo, selectedInimigo, prescricoes, produtos, culturasMap, inimigosMap,
  distribuidores, onSelectCulturaInimigo, onSelectProduto, onOpenGuia,
}) => {
  const hasCult = selectedEppo !== '' && selectedEppo !== ALL_OPTION_ID;
  const hasInim = selectedInimigo !== '' && selectedInimigo !== ALL_OPTION_ID;

  const cockpitCultura = useMemo(
    () => (hasCult && !hasInim ? resolverCockpitCultura(selectedEppo, prescricoes, produtos, culturasMap, inimigosMap) : null),
    [hasCult, hasInim, selectedEppo, prescricoes, produtos, culturasMap, inimigosMap],
  );
  const cockpitInimigo = useMemo(
    () => (hasInim && !hasCult ? resolverCockpitInimigo(selectedInimigo, prescricoes, culturasMap, inimigosMap) : null),
    [hasInim, hasCult, selectedInimigo, prescricoes, culturasMap, inimigosMap],
  );
  const comparativo = useMemo(
    () => (hasCult && hasInim ? resolverComparativoIntersecao(selectedEppo, selectedInimigo, prescricoes, produtos, culturasMap, inimigosMap) : null),
    [hasCult, hasInim, selectedEppo, selectedInimigo, prescricoes, produtos, culturasMap, inimigosMap],
  );

  if (cockpitCultura) {
    return (
      <section className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D734B]">Cockpit da Cultura</span>
            <h2 className="text-base font-extrabold text-[#114037] flex items-center gap-2"><Sprout className="h-4 w-4" strokeWidth={1.75} />{cockpitCultura.culturaLabel}</h2>
          </div>
          <button type="button" onClick={() => onOpenGuia('CULTURA_FENOLOGIA')} className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-[#114037] bg-white px-3 py-1.5 text-xs font-bold text-[#114037] hover:bg-emerald-50 cursor-pointer">
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} /> Guia BBCH &amp; Cultura
          </button>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
          <p className="text-xs font-bold text-[#114037]">Janelas Fenológicas Críticas (BBCH)</p>
          <div className="flex flex-wrap gap-1.5">
            {cockpitCultura.janelasBbch.length > 0 ? cockpitCultura.janelasBbch.map((b) => (
              <span key={b} className="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#114037]">{b}</span>
            )) : <span className="text-xs text-slate-600">Consultar estádios BBCH em cada produto homologado.</span>}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700">Inimigos Culturais desta Cultura (selecione para cruzar finalidade):</p>
          <div className="flex flex-wrap gap-2">
            {cockpitCultura.inimigos.slice(0, 24).map((inim) => (
              <button key={inim.key} type="button" onClick={() => onSelectCulturaInimigo(selectedEppo, inim.key)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-[#1D734B] hover:bg-emerald-50 cursor-pointer">
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getInimigoCategoriaBadgeClass(inim.categoriaSemantica)}`}>{inim.categoriaSemantica}</span>
                <span>{inim.label}</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] text-[#114037]">{inim.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700">Produtos Homologados para a Cultura ({cockpitCultura.produtos.length}):</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {cockpitCultura.produtos.slice(0, 12).map((p) => {
              const prodObj = produtos.find((pr) => pr.apv_acm === p.apv_acm);
              const sem = getEstadoVisualSemantica(prodObj?.estado_sifito);
              return (
                <button key={p.apv_acm} type="button" onClick={() => onSelectProduto(p.apv_acm)} className={`flex min-h-[48px] flex-col justify-between rounded-xl border p-3 text-left cursor-pointer ${sem.cardClass}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#114037]">{p.nome_comercial} · <span className="font-mono">{p.apv_acm}</span></span>
                    <PppEstadoBadge estado={prodObj?.estado_sifito} contexto="PRODUTO" />
                  </div>
                  <span className="mt-0.5 truncate text-[11px] text-slate-600">{p.substancias}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  if (cockpitInimigo) {
    return (
      <section className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D734B]">Cockpit do Inimigo Cultural</span>
            <h2 className="text-base font-extrabold text-[#114037] flex items-center gap-2"><Bug className="h-4 w-4" strokeWidth={1.75} />{cockpitInimigo.inimigoLabel}</h2>
          </div>
          <button type="button" onClick={() => onOpenGuia('INIMIGO_PROTECAO_INTEGRADA')} className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-[#114037] bg-white px-3 py-1.5 text-xs font-bold text-[#114037] hover:bg-emerald-50 cursor-pointer">
            <BookOpen className="h-3.5 w-3.5" strokeWidth={1.75} /> Guia Proteção Integrada
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
          <p className="text-xs font-bold text-[#114037]">Biologia &amp; Alvos Biológicos</p>
          <div className="flex flex-wrap gap-1.5">
            {cockpitInimigo.alvosBiologicos.map((alvo) => (
              <span key={alvo} className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#114037]">{alvo}</span>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#114037]"><ShieldCheck className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />8 Princípios Obrigatórios da Proteção Integrada (Lei n.º 26/2013, Anexo II)</p>
          <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-[11px] text-slate-700">
            {PRINCIPIOS_PROTECAO_INTEGRADA.map((pr) => (
              <li key={pr} className="flex items-start gap-1.5 rounded-lg bg-white p-2 border border-emerald-100">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3CA64C]" strokeWidth={1.75} /><span>{pr}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700">Culturas Afetadas (1 clique abre o comparativo Cultura + Inimigo):</p>
          <div className="flex flex-wrap gap-2">
            {cockpitInimigo.culturas.slice(0, 24).map((cult) => (
              <button key={cult.key} type="button" onClick={() => onSelectCulturaInimigo(cult.key, selectedInimigo)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-[#1D734B] hover:bg-emerald-50 cursor-pointer">
                <span>{cult.label}</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] text-[#114037]">{cult.count}</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (!comparativo) return null;

  return (
    <section className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#1D734B]">Comparativo de Rotação &amp; Finalidade</span>
          <h2 className="text-base font-extrabold text-[#114037] flex items-center gap-2"><Layers className="h-4 w-4" strokeWidth={1.75} />{comparativo.culturaLabel} + {comparativo.inimigoLabel}</h2>
        </div>
        <span className="rounded-full bg-emerald-100 px-3 py-1 font-mono text-xs font-bold text-[#114037]">{comparativo.itens.length} produtos</span>
      </div>
      <div className="space-y-2">
        {comparativo.itens.map((item) => {
          const dist = resolverEmpresaDistribuidora(item.titular, distribuidores);
          const prodObj = produtos.find((p) => p.apv_acm === item.apv_acm);
          const sem = getEstadoVisualSemantica(prodObj?.estado_sifito);
          return (
            <button key={item.apv_acm} type="button" onClick={() => onSelectProduto(item.apv_acm)} className={`flex min-h-[52px] w-full flex-col gap-2 rounded-2xl border p-3 text-left sm:flex-row sm:items-center sm:justify-between cursor-pointer ${sem.cardClass}`}>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-extrabold text-[#114037]">{item.nome_comercial} <span className="font-mono text-xs text-slate-600">({item.apv_acm})</span></p>
                  <PppEstadoBadge estado={prodObj?.estado_sifito} contexto="FINALIDADE" />
                </div>
                <p className="text-[11px] text-slate-600">{dist.distribuidora ? `Distribuidora: ${dist.distribuidora.nome_comercial} · ` : ''}Detentora: {dist.detentoraAutorizacao}</p>
                <div className="flex flex-wrap gap-1">
                  {item.moaTags.map((m) => <span key={m} className="rounded-full border border-emerald-300 bg-white px-2 py-0.5 text-[10px] font-bold text-[#114037]">{m}</span>)}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2 text-xs font-mono font-bold text-[#114037]">
                <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1">Dose: {item.doseTexto}</span>
                <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1">IS: {item.intervaloSeguranca}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
