import React from 'react';
import { Bug, Droplets, ExternalLink, HardHat, HeartPulse, Recycle, Sprout, Waves } from 'lucide-react';
import type { ParecerTecnicoPpp } from '../../lib/database/ppp-query-engine.service.ts';
import type { GuiaTopicId } from './ppp-guia-topics';
import { hintAbelhas, hintAquatica } from './ppp-metric-hints';
import {
  formatKocPt, interpretarDt50Pratico, interpretarGusPratico,
  interpretarKocPratico, interpretarToxHumanaPratica,
} from './ppp-interpretacao-parametros.helper';
import { PppInfoCardWrapper } from './PppInfoCardWrapper';
import { DEFINICOES_EPI_SEED, type PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import { formatPtNumber } from './usePppCatalogo';

interface PppTabAmbienteDroneProps {
  readonly estadoMembro: string;
  readonly parecer: ParecerTecnicoPpp;
  readonly prescricao: PrescricaoFitofarmaceuticaSeed | null;
  readonly hasCombinacaoEspecifica: boolean;
  readonly onSelecionarFinalidadeClick?: () => void;
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
}

export const PppTabAmbienteDrone: React.FC<PppTabAmbienteDroneProps> = ({
  parecer, prescricao, hasCombinacaoEspecifica, onSelecionarFinalidadeClick, onOpenGuia,
}) => {
  const sub = parecer.avaliacoes_substancias[0];
  const eco = sub?.ecotoxicologia;
  const params = sub?.parametros_fisico_quimicos;
  const lmr = sub?.lmr_vigente;
  const epis = prescricao ? DEFINICOES_EPI_SEED.filter((e) => prescricao.codigos_epi.includes(e.codigo_epi)) : DEFINICOES_EPI_SEED;

  return (
    <div className="space-y-4">
      {hasCombinacaoEspecifica && prescricao ? (
        <PppInfoCardWrapper title="Segurança Operacional, LMR & EPI por Fase" summary="Limites, IS, IR e EPI obrigatórios." topicId="EPI_SEGURANCA" onOpenGuia={onOpenGuia} icon={<HardHat className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500">Máximo Aplicações</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900">{prescricao.max_aplicacoes} / ciclo cultural</p>
              <p className="mt-1 text-xs text-slate-600">Limite anual por ciclo cultural.</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500">Intervalo Mínimo</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900">{prescricao.intervalo_minimo_dias} dias</p>
              <p className="mt-1 text-xs text-slate-600">Dias entre aplicações.</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500">Intervalo Segurança</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900">{prescricao.intervalo_seguranca_dias === 1 ? '1 dia' : `${prescricao.intervalo_seguranca_dias} dias`}</p>
              <p className="mt-1 text-xs text-slate-600">Tempo mínimo até à colheita.</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500">Intervalo Reentrada</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900">{prescricao.intervalo_reentrada_horas} horas</p>
              <p className="mt-1 text-xs text-slate-600">Tempo mínimo sem entrada.</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-500">LMR</p>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900">{lmr ? `${formatPtNumber(lmr.lmr_mg_kg, 2)} mg/kg` : 'N/D'}</p>
              <p className="mt-1 text-xs text-slate-600">Teto legal na colheita.</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {epis.map((epi) => (
              <div key={epi.codigo_epi} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                <p className="font-bold text-slate-900">{epi.nome_curto} ({epi.fase_operacional})</p>
                <p className="mt-0.5 text-slate-600">{epi.descricao_detalhada}</p>
              </div>
            ))}
          </div>
        </PppInfoCardWrapper>
      ) : (
        <section className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 shadow-xs flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-[#114037]">Parâmetros Intrínsecos da Substância</h3>
            <p className="text-xs text-slate-700">Limites específicos da finalidade (Máx. Aplicações, Intervalo Mínimo, Intervalo de Segurança, LMR, SPe3 da cultura e EPI) ficam disponíveis após escolher Cultura + Inimigo Cultural.</p>
          </div>
          {onSelecionarFinalidadeClick && (
            <button type="button" onClick={onSelecionarFinalidadeClick} className="touch-target shrink-0 rounded-xl bg-[#114037] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1D734B] cursor-pointer">
              Escolher Cultura + Inimigo
            </button>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <PppInfoCardWrapper title="Polinizadores (Abelhas) & SPe8" summary="Toxicidade apícola intrínseca e restrição SPe8." topicId="ABELHAS_SPE8" onOpenGuia={onOpenGuia} icon={<Bug className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}>
          <p className="font-mono text-base font-bold tabular-nums text-slate-900">
            LD50: {eco ? `${formatPtNumber(eco.apis_tox_ld50, 1)} µg/abelha` : 'N/D'} ({sub?.classificacao_abelhas ?? 'N/D'})
          </p>
          <p className="mt-1 text-xs text-slate-600">{hintAbelhas(eco?.apis_tox_ld50)}</p>
          {hasCombinacaoEspecifica && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{prescricao?.restricao_abelhas_spe8 ?? 'Respeitar ausência de floração e atividade de abelhas.'}</p>
          )}
        </PppInfoCardWrapper>

        <PppInfoCardWrapper title="Lixiviação (Índice GUS, DT50 & Koc)" summary="Persistência e risco de lixiviação." topicId="GUS_DT50_KOC" onOpenGuia={onOpenGuia} icon={<Droplets className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-2.5">
              <span className="block text-[10px] font-semibold text-slate-500">GUS</span>
              <p className="font-mono text-xs font-bold tabular-nums text-slate-900">{eco ? formatPtNumber(eco.indice_gus, 2) : 'N/D'}</p>
              <p className="mt-1 text-xs text-slate-600">{interpretarGusPratico(eco?.indice_gus, sub?.classificacao_lixiviacao)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <span className="block text-[10px] font-semibold text-slate-500">DT50 solo</span>
              <p className="font-mono text-xs font-bold tabular-nums text-slate-900">{params && params.dt50_solo_dias > 0 ? `${formatPtNumber(params.dt50_solo_dias, 0)} d` : 'N/D'}</p>
              <p className="mt-1 text-xs text-slate-600">{interpretarDt50Pratico(params?.dt50_solo_dias)}</p>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <span className="block text-[10px] font-semibold text-slate-500">Koc</span>
              <p className="font-mono text-xs font-bold tabular-nums text-slate-900">{formatKocPt(params?.koc)}</p>
              <p className="mt-1 text-xs text-slate-600">{interpretarKocPratico(params?.koc)}</p>
            </div>
          </div>
        </PppInfoCardWrapper>

        <PppInfoCardWrapper title="Toxicidade Aquática & Zona Tampão (SPe3)" summary="Fauna aquática e auxiliares." topicId="ZONA_TAMPAO_SPE3" onOpenGuia={onOpenGuia} icon={<Waves className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}>
          <p className="font-mono text-sm font-bold tabular-nums text-slate-900">
            LC50/EC50: {eco?.ecotox_aquatica_lc50_mg_l !== undefined ? `${formatPtNumber(eco.ecotox_aquatica_lc50_mg_l, 2)} mg/L` : 'N/D'}
            {hasCombinacaoEspecifica && ` · SPe3 Base: ${prescricao?.zona_tampao_spe3_metros ?? 20} m`}
          </p>
          <p className="mt-1 text-xs text-slate-600">{hintAquatica(eco?.ecotox_aquatica_lc50_mg_l)}</p>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600"><Sprout className="h-3.5 w-3.5 shrink-0 text-[#1D734B]" strokeWidth={1.75} />Auxiliares: {eco?.impacto_auxiliares ?? 'Consultar compatibilidade com fauna auxiliar.'}</p>
        </PppInfoCardWrapper>

        <PppInfoCardWrapper title="Toxicologia Humana (EFSA OpenFoodTox)" summary="Limiares para consumidor e operador." topicId="TOXICOLOGIA_HUMANA" onOpenGuia={onOpenGuia} icon={<HeartPulse className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-2.5"><span className="block text-[10px] font-semibold text-slate-500">ADI</span><p className="font-mono text-xs font-bold tabular-nums text-slate-900">{eco && eco.adi > 0 ? `${formatPtNumber(eco.adi, 3)} mg/kg` : 'N/D'}</p><p className="mt-1 text-xs text-slate-600">{interpretarToxHumanaPratica('ADI')}</p></div>
            <div className="rounded-lg bg-slate-50 p-2.5"><span className="block text-[10px] font-semibold text-slate-500">ARfD</span><p className="font-mono text-xs font-bold tabular-nums text-slate-900">{eco && eco.arfd > 0 ? `${formatPtNumber(eco.arfd, 3)} mg/kg` : 'N/D'}</p><p className="mt-1 text-xs text-slate-600">{interpretarToxHumanaPratica('ARfD')}</p></div>
            <div className="rounded-lg bg-slate-50 p-2.5"><span className="block text-[10px] font-semibold text-slate-500">AOEL</span><p className="font-mono text-xs font-bold tabular-nums text-slate-900">{eco && eco.aoel > 0 ? `${formatPtNumber(eco.aoel, 3)} mg/kg` : 'N/D'}</p><p className="mt-1 text-xs text-slate-600">{interpretarToxHumanaPratica('AOEL')}</p></div>
          </div>
        </PppInfoCardWrapper>
      </div>

      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#114037]"><Recycle className="h-4 w-4 text-[#3CA64C]" strokeWidth={1.75} />Gestão de Embalagens Vazias — Sistema VALORFITO</h3>
            <p className="text-xs leading-relaxed text-slate-700">Efetuar a tripla lavagem para o depósito do pulverizador, inutilizar as embalagens, acondicionar nos sacos específicos e entregar gratuitamente num Ponto de Retoma autorizado, obtendo o respetivo comprovativo para auditorias DGAV, PAC e GLOBALG.A.P.</p>
          </div>
          <a href="https://valorfito.com/pontos-de-retoma/" target="_blank" rel="noopener noreferrer" className="touch-target inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#114037] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1D734B]">Pontos de Retoma VALORFITO <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} /></a>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 border-t border-emerald-200/80 pt-3 text-xs">
          <a href="https://www.valorfito.com/docs/Funcionamento%20do%20Sistema%20Valorfito-2025.pdf" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-semibold text-[#114037] hover:bg-emerald-50">Guia de Funcionamento <ExternalLink className="h-3 w-3" strokeWidth={1.75} /></a>
          <a href="https://valorfito.com/intervenientes/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-semibold text-[#114037] hover:bg-emerald-50">Intervenientes <ExternalLink className="h-3 w-3" strokeWidth={1.75} /></a>
          <a href="https://valorfito.com/informacao_valorfito/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-semibold text-[#114037] hover:bg-emerald-50">Informação Técnica <ExternalLink className="h-3 w-3" strokeWidth={1.75} /></a>
          <a href="https://valorfito.com/legislacao/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 font-semibold text-[#114037] hover:bg-emerald-50">Legislação Aplicável <ExternalLink className="h-3 w-3" strokeWidth={1.75} /></a>
        </div>
      </section>
    </div>
  );
};
