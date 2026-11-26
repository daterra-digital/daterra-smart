import React, { useRef } from 'react';
import { ArrowLeft, Ban, Bug, ExternalLink, FlaskRound, Info, Search, Sprout, X } from 'lucide-react';
import type { ParecerTecnicoPpp } from '../../lib/database/ppp-query-engine.service.ts';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData';
import { ALL_OPTION_ID, type SifitoFiltroEstado } from './ppp-cascade.helper';
import { sanitizeWebsiteUrl, type ResolucaoDistribuidora } from './ppp-distribuidores.helper';
import { resolverEstadoBannerEBadge } from './ppp-estado-visual.helper';
import type { FunnelEntryMode, SugestoesPreditivasCruzadas } from './ppp-funnel-search.helper';
import type { GuiaTopicId } from './ppp-guia-topics';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import { formatConcentracaoBoxLines, formatMetricBoxLines, formatNumeroRegisto, getFormulacaoDescricao, type MetricBoxLines } from './ppp-terminologia-legivel.helper';
import { PppEstadoBadge } from './PppEstadoBadge';
import { PppPredictivePanel } from './PppPredictivePanel';
import { formatPtNumber } from './usePppCatalogo';

interface PppFirstPlanCardProps {
  readonly parecer: ParecerTecnicoPpp | null; readonly prescricao: PrescricaoFitofarmaceuticaSeed | null;
  readonly filtroSifito: SifitoFiltroEstado; readonly selectedEppo: string; readonly selectedInimigo: string;
  readonly culturaOptions: CatalogSelectOption[]; readonly inimigoOptions: CatalogSelectOption[];
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
  readonly searchQuery: string; readonly onSearchQueryChange: (q: string) => void;
  readonly isTelaInicial: boolean; readonly onVoltarAoInicio: () => void;
  readonly activeDirectoryMode: FunnelEntryMode | null; readonly entryMode: FunnelEntryMode;
  readonly onEntryAction: (m: FunnelEntryMode) => void;
  readonly sugestoesPreditivas: SugestoesPreditivasCruzadas;
  readonly onSelectFunilContexto: (eppo: string, inimigo: string, apv?: string) => void;
  readonly resolucaoDistribuidora: ResolucaoDistribuidora; readonly onOpenDistribuidorModal: () => void;
}

const MetricLinesView: React.FC<{ lines: MetricBoxLines }> = ({ lines }) => (
  lines.single ? (
    <p className="mt-1.5 font-mono text-[13px] font-extrabold tabular-nums whitespace-nowrap">{lines.single}</p>
  ) : (
    <div className="mt-1 space-y-0.5 font-mono text-xs font-extrabold tabular-nums">
      <p className="whitespace-nowrap">{lines.minLine}</p>
      <p className="whitespace-nowrap">{lines.maxLine}</p>
    </div>
  )
);

const ENTRY_PLACEHOLDERS: Readonly<Record<FunnelEntryMode, string>> = {
  produto: 'Pesquisar produto, substância ativa, n.º autorização ou código FRAC/IRAC/HRAC...',
  cultura: 'Pesquisar cultura (ex.: vinha, batateira, oliveira) para ver inimigos e produtos...',
  inimigo: 'Pesquisar inimigo cultural (ex.: míldio, traça, tuta) para ver culturas e soluções...',
};

export const PppFirstPlanCard: React.FC<PppFirstPlanCardProps> = (props) => {
  const { parecer, prescricao } = props;
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const produto = parecer?.produto ?? null;
  const hasCombinacaoEspecifica = Boolean(props.selectedEppo && props.selectedEppo !== ALL_OPTION_ID && props.selectedInimigo && props.selectedInimigo !== ALL_OPTION_ID);
  const { estadoEfetivo, contexto: estadoContexto, visual: estadoVisual } = resolverEstadoBannerEBadge({
    produtoEstado: produto?.estado_sifito,
    prescricaoEstado: prescricao?.estado_sifito,
    hasCombinacaoEspecifica,
    filtroSifito: props.filtroSifito,
  });
  const theme = estadoVisual.bannerTheme;
  const labelOf = (opts: CatalogSelectOption[], id: string) => opts.find((o) => o.id === id)?.label ?? '';
  const culturaLabel = labelOf(props.culturaOptions, props.selectedEppo) || prescricao?.nome_cultura_pt || props.selectedEppo;
  const inimigoLabel = labelOf(props.inimigoOptions, props.selectedInimigo) || prescricao?.nome_inimigo_pt || props.selectedInimigo;
  const finalidadeTexto = `${culturaLabel} + ${inimigoLabel}`;
  const doseLines: MetricBoxLines = prescricao ? formatMetricBoxLines(prescricao.dose_solo_ga_min, prescricao.dose_solo_ga_max, prescricao.unidade_ga, 2) : { single: 'N/D' };
  const concLines: MetricBoxLines = prescricao ? formatConcentracaoBoxLines(prescricao.concentracao_min, prescricao.concentracao_max, prescricao.unidade_concentracao) : { single: 'N/D' };
  const volLines: MetricBoxLines = prescricao ? formatMetricBoxLines(prescricao.volume_calda_min_l_ha, prescricao.volume_calda_max_l_ha, prescricao.unidade_volume_calda ?? 'L/ha', 0) : { single: 'N/D' };
  const isDias = prescricao?.intervalo_seguranca_dias ?? 0;
  const isText = prescricao ? (isDias === 1 ? '1 dia' : `${isDias} dias`) : 'N/D';
  const registoLabel = produto ? formatNumeroRegisto(produto.apv_acm, produto.tipo_autorizacao) : '';
  const formulacao = getFormulacaoDescricao(produto?.tipo_formulacao_gifap ?? produto?.tipo_formulacao);
  const compResumo = produto ? produto.substancias_ativas.map((s) => `${s.substancia.nome_comum_iso} · Composição: ${formatPtNumber(s.concentracao, 1)} ${s.unidade_concentracao}`).join(' + ') : '';
  const { distribuidora, detentoraAutorizacao } = props.resolucaoDistribuidora;
  const safeSite = sanitizeWebsiteUrl(distribuidora?.website);
  const handleEntryClick = (m: FunnelEntryMode) => { props.onEntryAction(m); searchInputRef.current?.focus(); };

  return (
    <section className="space-y-4">
      {!props.isTelaInicial && produto && (
        <div className={`rounded-2xl p-5 shadow-sm ${theme.cardClass}`}>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 xl:items-center">
            <div className={hasCombinacaoEspecifica ? 'xl:col-span-5' : 'xl:col-span-12'}>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-md px-2.5 py-0.5 font-mono text-xs font-bold whitespace-nowrap ${theme.chipClass}`}>{registoLabel}</span>
                <PppEstadoBadge estado={estadoEfetivo} contexto={estadoContexto} />
                <button type="button" onClick={() => props.onOpenGuia('SIFITO_ESTADOS')} aria-label="Explicação das categorias SIFITO" className={`rounded-full p-1 ${theme.chipClass}`}><Info className="h-3.5 w-3.5" strokeWidth={1.75} /></button>
              </div>
              <h2 className="mt-1.5 text-xl font-extrabold">{produto.nome_comercial}</h2>
              {(produto.distintivos_complementares?.length ?? 0) > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {produto.distintivos_complementares!.slice(0, 4).map((tag) => (
                    <span key={tag} className={`rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${theme.chipClass}`}>{tag}</span>
                  ))}
                </div>
              )}
              <div className={`mt-1 space-y-0.5 text-xs ${theme.metricLabelClass}`}>
                <p className="flex flex-wrap items-center gap-1.5">
                  <strong>Empresa Distribuidora:</strong>{' '}
                  {distribuidora ? (safeSite ? <a href={safeSite} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold underline hover:opacity-85">{distribuidora.nome_comercial} <ExternalLink className="h-3 w-3" strokeWidth={1.75} /></a> : <span>{distribuidora.nome_comercial}</span>) : 'Não associada'}
                </p>
                <p><strong>Empresa Detentora da Autorização:</strong> {detentoraAutorizacao}</p>
                <button type="button" onClick={props.onOpenDistribuidorModal} className="text-[11px] underline opacity-90 hover:opacity-100 cursor-pointer">A informação não está correta? Atualize aqui</button>
              </div>
              {theme.bloqueiaAcao && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-black/25 px-3 py-1.5 text-xs font-bold text-white"><Ban className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} /> Venda e uso interditos — personalização e exportação bloqueadas.</p>
              )}
            </div>
            {hasCombinacaoEspecifica && (
              <div className="space-y-2 xl:col-span-7">
                <div title={finalidadeTexto} className={`flex items-center gap-2 rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold ${theme.metricBoxClass} ${theme.metricLabelClass}`}>
                  <Sprout className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" /><span className="truncate">{finalidadeTexto}</span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  <div className={`rounded-xl px-3.5 py-2.5 ${theme.metricBoxClass}`}><p className={`text-[10px] font-bold uppercase tracking-wider ${theme.metricLabelClass}`}>Dose Autorizada</p><MetricLinesView lines={doseLines} /></div>
                  <div className={`rounded-xl px-3.5 py-2.5 ${theme.metricBoxClass}`}><p className={`text-[10px] font-bold uppercase tracking-wider ${theme.metricLabelClass}`}>Concentração</p><MetricLinesView lines={concLines} /></div>
                  <div className={`rounded-xl px-3.5 py-2.5 ${theme.metricBoxClass}`}><p className={`text-[10px] font-bold uppercase tracking-wider ${theme.metricLabelClass}`}>Volume Calda</p><MetricLinesView lines={volLines} /></div>
                  <div className={`rounded-xl px-3.5 py-2.5 ${theme.metricBoxClass}`}><p className={`text-[10px] font-bold uppercase tracking-wider ${theme.metricLabelClass}`}>Intervalo Segurança</p><p className="mt-1.5 font-mono text-[13px] font-extrabold tabular-nums whitespace-nowrap">{isText}</p></div>
                </div>
              </div>
            )}
          </div>
          <div className={`mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl px-3.5 py-2.5 text-xs ${theme.metricBoxClass}`}>
            <span><strong className={theme.metricLabelClass}>Formulação:</strong> {formulacao.textoCompleto}</span>
            <span><strong className={theme.metricLabelClass}>Substância ativa:</strong> {compResumo}</span>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 text-[10px] sm:text-xs font-bold uppercase tracking-wide sm:tracking-wider text-slate-500">Pesquisa de Produto Fitofarmacêutico</p>
          {!props.isTelaInicial && (
            <button type="button" onClick={props.onVoltarAoInicio} className="inline-flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#114037] hover:bg-emerald-100 cursor-pointer">
              <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /><span>Voltar ao início</span>
            </button>
          )}
        </div>
        <div className="flex h-12 box-border overflow-hidden items-center gap-2 rounded-full border border-slate-200 bg-white pl-4 pr-1.5 shadow-xs transition focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-700/15">
          <Search className="h-4 w-4 shrink-0 text-slate-400" strokeWidth={1.75} aria-hidden="true" />
          <input ref={searchInputRef} type="text" inputMode="search" role="searchbox" value={props.searchQuery} onChange={(e) => props.onSearchQueryChange(e.target.value)} placeholder={ENTRY_PLACEHOLDERS[props.entryMode]} aria-label="Pesquisar produto fitofarmacêutico" className="w-full min-w-0 bg-transparent text-sm leading-5 text-slate-900 placeholder:text-slate-400 focus:outline-none" />
          <button type="button" onClick={() => props.onSearchQueryChange('')} aria-label="Limpar pesquisa" tabIndex={props.searchQuery.length > 0 ? 0 : -1} aria-hidden={props.searchQuery.length === 0} className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 ${props.searchQuery.length > 0 ? 'cursor-pointer' : 'invisible pointer-events-none'}`}><X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /></button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {([
            ['produto', 'Pesquisar Produto', FlaskRound],
            ['cultura', 'Pesquisar Cultura', Sprout],
            ['inimigo', 'Pesquisar Inimigo Cultural', Bug],
          ] as const).map(([id, label, Icon]) => {
            const isActive = props.activeDirectoryMode === id;
            return (
              <button key={id} type="button" onClick={() => handleEntryClick(id)} className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${isActive ? 'border-[#114037] bg-[#114037] text-white shadow-xs' : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-[#1D734B] hover:bg-emerald-50/50'}`}>
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /><span>{label}</span>
              </button>
            );
          })}
        </div>

        <PppPredictivePanel query={props.searchQuery} entryMode={props.entryMode} sugestoes={props.sugestoesPreditivas} onSelectFunilContexto={props.onSelectFunilContexto} />
      </div>
    </section>
  );
};
