import React from 'react';
import { Award, Calendar, FileCheck2, FlaskRound, Tag } from 'lucide-react';
import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import { getEstadoVisualSemantica } from './ppp-estado-visual.helper';
import type { GrupoCulturasInimigos } from './ppp-culturas-inimigos.helper';
import type { GuiaTopicId } from './ppp-guia-topics';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import {
  formatarDataPt,
  formatNumeroRegisto,
  getFormulacaoDescricao,
  getTipoAutorizacaoExtenso,
  resolverPrazosDivergentesFinalidade,
} from './ppp-terminologia-legivel.helper';
import { PppComposicaoSegurancaCard } from './PppComposicaoSegurancaCard';
import { PppCulturasInimigosCard } from './PppCulturasInimigosCard';
import { PppEstadoBadge } from './PppEstadoBadge';
import { PppInfoCardWrapper } from './PppInfoCardWrapper';

interface PppTabAutorizacaoProps {
  readonly produto: DimensaoIdentidadeProduto;
  readonly prescricao?: PrescricaoFitofarmaceuticaSeed | null;
  readonly gruposCulturasInimigos?: readonly GrupoCulturasInimigos[];
  readonly selectedEppo?: string;
  readonly selectedInimigo?: string;
  readonly onSelectFinalidade?: (culturaKey: string, inimigoKey: string) => void;
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
}

export const PppTabAutorizacao: React.FC<PppTabAutorizacaoProps> = ({
  produto,
  prescricao,
  gruposCulturasInimigos = [],
  selectedEppo,
  selectedInimigo,
  onSelectFinalidade,
  onOpenGuia,
}) => {
  const prodVis = getEstadoVisualSemantica(produto.estado_sifito, 'PRODUTO');
  const finVis = prescricao ? getEstadoVisualSemantica(prescricao.estado_sifito, 'FINALIDADE') : null;
  const registoLabel = formatNumeroRegisto(produto.apv_acm, produto.tipo_autorizacao);
  const isTrap = /\b(trap|armadilha)\b/i.test(produto.nome_comercial) || produto.substancias_ativas.some((s) => /armadilha/i.test(s.unidade_concentracao));
  const formulacao = getFormulacaoDescricao(produto.tipo_formulacao_gifap ?? produto.tipo_formulacao, isTrap);
  const datas = produto.datas_autorizacao;
  const prodDates = [
    { label: 'Submissão da Homologação', value: formatarDataPt(datas?.submissao_dossier) },
    { label: 'Validade da Homologação', value: formatarDataPt(datas?.validade_dossier) },
    { label: 'Limite Comercialização', value: formatarDataPt(datas?.limite_comercializacao) },
    { label: 'Limite de Aplicação', value: formatarDataPt(datas?.limite_aplicacao) },
  ];
  const autorizacaoFinPt = formatarDataPt(prescricao?.autorizacao_finalidade);
  const finDates = resolverPrazosDivergentesFinalidade(datas, prescricao);

  return (
    <div className="space-y-4">
      <PppInfoCardWrapper title="Autorização & Cronologia Regulamentar" summary="Registo, âmbito de utilização e prazos legais." topicId="AUTORIZACAO_DATAS" onOpenGuia={onOpenGuia} icon={<FileCheck2 className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold text-slate-500">Tipo &amp; Registo</p>
            <p className="mt-1 text-sm font-bold text-[#114037]">{registoLabel}</p>
            <div className="mt-2 space-y-1.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-slate-600">Produto:</span>
                <PppEstadoBadge estado={produto.estado_sifito} contexto="PRODUTO" />
              </div>
              <p className="text-[10px] leading-snug text-slate-600">{prodVis.tooltip}</p>
              {prescricao && finVis && (
                <div className="border-t border-slate-200 pt-1.5 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-600">Finalidade:</span>
                    <PppEstadoBadge estado={prescricao.estado_sifito} contexto="FINALIDADE" />
                  </div>
                  <p className="text-[10px] leading-snug text-slate-600">{finVis.tooltip}</p>
                </div>
              )}
            </div>
            <p className="mt-1.5 text-xs font-medium text-slate-700">{getTipoAutorizacaoExtenso(produto)}</p>
            {prescricao?.tipo_utilizacao && <p className="mt-1 text-[11px] text-slate-600">Âmbito finalidade: {prescricao.tipo_utilizacao}</p>}
            {autorizacaoFinPt !== 'N/D' && (
              <p className="mt-1 text-[11px] text-slate-600">
                Autorização da finalidade: <span className="font-mono font-semibold tabular-nums text-slate-800">{autorizacaoFinPt}</span>
              </p>
            )}
            {(produto.distintivos_complementares?.length ?? 0) > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {produto.distintivos_complementares!.map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1 rounded-full border border-teal-300 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-900"><Award className="h-3 w-3" strokeWidth={1.75} />{tag}</span>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold text-slate-500">Titular</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{produto.titular ?? 'Titular não declarado no SIFITO'}</p>
            <p className="mt-1 text-xs text-slate-600">Detentor da autorização nacional.</p>
            {prescricao && (
              <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-2 text-[11px] text-slate-700">
                <p className="flex items-center gap-1 font-bold text-[#114037]"><Tag className="h-3 w-3" strokeWidth={1.75} />Uso Menor (UM): {prescricao.uso_menor ?? 'Não'}</p>
                {prescricao.um_no_rotulo && <p className="mt-0.5">No rótulo: {prescricao.um_no_rotulo}</p>}
                {prescricao.requerente_um && <p className="mt-0.5">Requerente UM: {prescricao.requerente_um}</p>}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold text-slate-500">Formulação</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <FlaskRound className="h-4 w-4 shrink-0 text-[#1D734B]" strokeWidth={1.75} />
              <span>{formulacao.textoCompleto}</span>
            </p>
            <p className="mt-1 text-xs text-slate-600">Define a posição de entrada na ordem de mistura W.A.L.E.S.</p>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cronologia da Homologação do Produto</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {prodDates.map((d) => (
              <div key={d.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-500"><Calendar className="h-3 w-3 text-[#1D734B]" strokeWidth={1.75} />{d.label}</p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">{d.value}</p>
              </div>
            ))}
          </div>
          {finDates.length > 0 && (
            <>
              <p className="pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Prazos Específicos da Finalidade Selecionada</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {finDates.map((d) => (
                  <div key={d.label} className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-slate-600"><Calendar className="h-3 w-3 text-[#1D734B]" strokeWidth={1.75} />{d.label}</p>
                    <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#114037]">{d.value}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </PppInfoCardWrapper>

      <PppComposicaoSegurancaCard produto={produto} onOpenGuia={onOpenGuia} />

      <PppCulturasInimigosCard
        apv={produto.apv_acm}
        grupos={gruposCulturasInimigos}
        selectedEppo={selectedEppo}
        selectedInimigo={selectedInimigo}
        onSelectFinalidade={onSelectFinalidade}
        onOpenGuia={onOpenGuia}
      />
    </div>
  );
};
