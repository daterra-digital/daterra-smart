import React from 'react';
import { AlertTriangle, Calculator, Droplets, FlaskConical, Globe, ListOrdered, Sprout, Tractor } from 'lucide-react';
import type { ResultadoCompatibilidadeCalda } from '../../lib/database/ppp-compatibility.engine.ts';
import type { ParecerTecnicoPpp } from '../../lib/database/ppp-query-engine.service.ts';
import type { PppCalcToolId } from './ppp-calculos.helper';
import { formatMetricRange } from './ppp-cascade.helper';
import { classificarCulturaGrupo3D } from './ppp-densidade.data';
import { resolverFormulacaoCanonicoTab2 } from './ppp-estado-visual.helper';
import type { GuiaTopicId } from './ppp-guia-topics';
import {
  formatSolubilidadePt, interpretarChuvaPratica, interpretarHidrolisePratica,
  interpretarLogKowPratico, interpretarPkaPratico, interpretarSolubilidadePratica,
} from './ppp-interpretacao-parametros.helper';
import { estruturarCondicoesEspecificas, traduzirIntervaloBbch } from './ppp-prescricao-detalhes.helper';
import type { PrescricaoFitofarmaceuticaSeed } from './ppp-prescricoes-seed';
import { formatConcentracaoCalda } from './ppp-terminologia-legivel.helper';
import { PppInfoCardWrapper } from './PppInfoCardWrapper';
import { formatPtNumber } from './usePppCatalogo';

interface PppTabPrescricaoProps {
  readonly estadoMembro: string; readonly prescricao: PrescricaoFitofarmaceuticaSeed | null;
  readonly parecer: ParecerTecnicoPpp; readonly mistura: ResultadoCompatibilidadeCalda | null;
  readonly hasCombinacaoEspecifica: boolean;
  readonly onSelecionarFinalidadeClick: () => void;
  readonly onOpenCalculadora: (tool: PppCalcToolId) => void;
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
}

export const PppTabPrescricao: React.FC<PppTabPrescricaoProps> = ({
  estadoMembro, prescricao, parecer, mistura, hasCombinacaoEspecifica,
  onSelecionarFinalidadeClick, onOpenCalculadora, onOpenGuia,
}) => {
  if (!prescricao) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
        Sem prescrição regulamentar registada para <strong>{parecer.produto.apv_acm}</strong> em <strong>{estadoMembro}</strong>. Consulte o Rótulo Autorizado.
      </div>
    );
  }

  const params = parecer.avaliacoes_substancias[0]?.parametros_fisico_quimicos;
  const formDesc = resolverFormulacaoCanonicoTab2(parecer.produto, mistura);
  const bbchInfo = traduzirIntervaloBbch(prescricao.epoca_fenologica ?? prescricao.estadios_bbch);
  const condEst = estruturarCondicoesEspecificas(prescricao.condicoes_especificas ?? prescricao.precaucoes_biologicas_mistura);
  const grupo3d = hasCombinacaoEspecifica ? classificarCulturaGrupo3D(prescricao.nome_cultura_pt || prescricao.eppo_cultura) : 'baixa';
  const eppo3dAtivo = grupo3d !== 'baixa';

  const metrics = [
    { label: 'Dose Autorizada', value: formatMetricRange(prescricao.dose_solo_ga_min, prescricao.dose_solo_ga_max, prescricao.unidade_ga, 2), hint: 'Teto regulamentar autorizado para aplicação.', disabled: false },
    { label: 'Concentração', value: formatConcentracaoCalda(prescricao.concentracao_min, prescricao.concentracao_max, prescricao.unidade_concentracao), hint: 'Diluição recomendada por 100 litros de água (hL).', calcTool: 'calda-conc' as PppCalcToolId, calcLabel: 'Mistura de Calda (Concentração)', disabled: false },
    { label: 'Volume de Calda', value: formatMetricRange(prescricao.volume_calda_min_l_ha, prescricao.volume_calda_max_l_ha, prescricao.unidade_volume_calda ?? 'L/ha', 0), hint: 'Caudal de água ajustável ao desenvolvimento foliar.', calcTool: 'calda-dose' as PppCalcToolId, calcLabel: 'Mistura de Calda (Dose)', disabled: false },
    { label: 'Modalidade / Cultivo', value: [prescricao.ambiente_cultivo || 'Conforme rótulo', prescricao.situacao_particular].filter(Boolean).join(' · '), hint: 'Sistema de produção e situação particular autorizada.', disabled: false },
    { label: 'Técnica e Equipamento', value: prescricao.tecnica_equipamento || 'Pulverização', hint: 'Método de aplicação e equipamento previsto no SIFITO.', disabled: false },
    { label: 'Dose EPPO 3D', value: eppo3dAtivo ? (prescricao.dose_eppo_lwa !== 'N/D' ? `${prescricao.dose_eppo_lwa} LWA` : 'Aplicável (Vinha / Pomar / Olival)') : 'Não aplicável a culturas baixas (2D)', hint: eppo3dAtivo ? prescricao.nota_validade_pais_3d : 'Apenas culturas arbóreas e arbustivas utilizam ajuste EPPO 3D.', calcTool: 'ajuste-eppo' as PppCalcToolId, calcLabel: 'Ajuste da Dose (Método EPPO)', disabled: !eppo3dAtivo },
  ];

  const propsTable = [
    { label: 'pH Ótimo da Calda', value: params?.ph_ideal_min !== undefined && params?.ph_ideal_max !== undefined ? `${formatPtNumber(params.ph_ideal_min, 1)} – ${formatPtNumber(params.ph_ideal_max, 1)}` : '6,0 – 7,5', hint: 'Manter a água nesta faixa antes de juntar o produto para estabilidade máxima.', hasPhBtn: true },
    { label: 'Hidrólise Alcalina', value: params?.hidrolise_alcalina_alerta ? 'Sensível (Evitar pH > 7,5)' : 'Estável em pH neutro', hint: interpretarHidrolisePratica(params?.hidrolise_alcalina_alerta) },
    { label: 'pKa', value: params?.pka !== undefined ? formatPtNumber(params.pka, 2) : (params?.pka_nota ?? 'Não ionizável'), hint: interpretarPkaPratico(params?.pka, params?.pka_nota) },
    { label: 'log Kow', value: params?.log_kow !== undefined ? formatPtNumber(params.log_kow, 2) : 'N/D', hint: interpretarLogKowPratico(params?.log_kow) },
    { label: 'Solubilidade', value: formatSolubilidadePt(params?.solubilidade_mg_l), hint: interpretarSolubilidadePratica(params?.solubilidade_mg_l) },
    { label: 'Resistência à lavagem (chuva)', value: params?.resistencia_chuva_horas !== undefined ? `${formatPtNumber(params.resistencia_chuva_horas, 1)} h${params.resistencia_chuva_classe ? ` · ${params.resistencia_chuva_classe}` : ''}` : 'N/D', hint: interpretarChuvaPratica(params?.resistencia_chuva_horas, params?.resistencia_chuva_classe) },
  ];

  return (
    <div className="space-y-4">
      {hasCombinacaoEspecifica ? (
        <PppInfoCardWrapper
          title={`Prescrição Regulamentar · País: ${prescricao.estado_membro}`} summary="Doses, modalidade, técnica e época fenológica."
          topicId="DOSES_EPPO_3D" onOpenGuia={onOpenGuia} icon={<Globe className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}
          badge={<span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#114037]">{prescricao.eppo_cultura} → {prescricao.eppo_inimigo}</span>}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {metrics.map((m) => (
              <div key={m.label} className={`rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between gap-2 ${m.disabled ? 'opacity-60' : ''}`}>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">{m.label}</p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">{m.value}</p>
                  <p className="mt-1 text-xs text-slate-600">{m.hint}</p>
                </div>
                {m.calcTool && (
                  <button type="button" disabled={m.disabled} onClick={() => onOpenCalculadora(m.calcTool)} className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold ${m.disabled ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400' : 'border-emerald-300 bg-white text-[#114037] hover:bg-emerald-50 cursor-pointer'}`}>
                    <Calculator className="h-3.5 w-3.5" strokeWidth={1.75} /> {m.calcLabel}
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 font-bold text-[#114037]"><Sprout className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />Época ou Estado Fenológico</p>
              {bbchInfo.faixaBbch && <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#114037] border border-emerald-300">{bbchInfo.faixaBbch}</span>}
            </div>
            <p className="mt-1.5 text-sm font-medium text-slate-800">{bbchInfo.textoPrincipal}</p>
            <p className="mt-1 text-xs text-[#114037]"><strong>Leitura Fenológica:</strong> {bbchInfo.resumoFenologico}</p>
          </div>
        </PppInfoCardWrapper>
      ) : (
        <section className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 shadow-xs flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold text-[#114037]">Selecione Cultura + Inimigo Cultural para Dose &amp; Prescrição</h3>
            <p className="text-xs text-slate-700">Os valores de dose autorizada, concentração, volume de calda e época BBCH variam por finalidade. As propriedades transversais da calda mantêm-se visíveis abaixo.</p>
          </div>
          <button type="button" onClick={onSelecionarFinalidadeClick} className="touch-target shrink-0 rounded-xl bg-[#114037] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1D734B] cursor-pointer">
            Escolher Cultura + Inimigo
          </button>
        </section>
      )}

      <PppInfoCardWrapper
        title="Condições Específicas, W.A.L.E.S. & Preparação da Calda" summary="Restrições agronómicas, SPe, operacionais e mistura."
        topicId="WALES_MISTURA" onOpenGuia={onOpenGuia} icon={<ListOrdered className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}
        badge={formDesc.sigla !== 'N/D' ? <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#114037]">Formulação {formDesc.textoCompleto}</span> : undefined}
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => onOpenCalculadora('ordem-wales')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#114037] hover:bg-emerald-100 cursor-pointer">
            <Calculator className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> Ordem de Mistura (WALES)
          </button>
          <button type="button" onClick={() => onOpenCalculadora('ph-hidrolise')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-[#114037] hover:bg-emerald-50 cursor-pointer">
            <Calculator className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> Consultar pH &amp; Hidrólise
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="flex items-center gap-1.5 font-bold text-slate-800"><Droplets className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} />Condições Agronómicas &amp; Calda</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700"><li>{prescricao.modo_preparacao_calda}</li>{hasCombinacaoEspecifica && condEst.agronomicas.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
            <p className="flex items-center gap-1.5 font-bold text-amber-950"><AlertTriangle className="h-3.5 w-3.5 text-amber-700" strokeWidth={1.75} />Precauções Ambientais &amp; SPe</p>
            {hasCombinacaoEspecifica && condEst.ambientaisSpe.length > 0 ? <ul className="mt-1.5 list-disc space-y-1 pl-4 text-amber-950">{condEst.ambientaisSpe.map((c) => <li key={c}>{c}</li>)}</ul> : <p className="mt-1.5 text-amber-900">Respeitar zona tampão e ausência de abelhas em floração conforme finalidade selecionada.</p>}
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="flex items-center gap-1.5 font-bold text-slate-800"><Tractor className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} />Restrições Operacionais</p>
            {hasCombinacaoEspecifica && condEst.operacionais.length > 0 ? <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700">{condEst.operacionais.map((c) => <li key={c}>{c}</li>)}</ul> : <p className="mt-1.5 text-slate-600">Cumprir EPI por fase, intervalo de reentrada e calibração do pulverizador.</p>}
          </div>
        </div>
        {mistura && mistura.ph_alvo_recomendado.min >= 6.0 && (
          <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
            <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" strokeWidth={1.75} /><p><strong>Exceção Cúprica (pH ≥ 6,0):</strong> Formulações com cobre exigem pH igual ou superior a 6,0 (alvo <span className="font-mono font-bold tabular-nums">{formatPtNumber(mistura.ph_alvo_recomendado.min, 1)}–{formatPtNumber(mistura.ph_alvo_recomendado.max, 1)}</span>) para evitar fitotoxicidade.</p></div>
            <button type="button" onClick={() => onOpenGuia('PH_EXCECAO_CUPRICA')} className="shrink-0 font-bold underline cursor-pointer">Ver regra</button>
          </div>
        )}
      </PppInfoCardWrapper>

      <PppInfoCardWrapper title="Propriedades Físico-Químicas (pKa, log Kow & Lavagem)" summary="Estabilidade química e persistência na calda." topicId="PKA_LOGKOW_CHUVA" onOpenGuia={onOpenGuia} icon={<FlaskConical className="h-4 w-4 text-[#1D734B]" strokeWidth={1.75} />}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {propsTable.map((prop) => (
            <div key={prop.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-slate-500">{prop.label}</p>
                <p className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">{prop.value}</p>
                <p className="mt-1 text-xs text-slate-600">{prop.hint}</p>
              </div>
              {prop.hasPhBtn && (
                <button type="button" onClick={() => onOpenCalculadora('ph-hidrolise')} className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#114037] hover:bg-emerald-50 cursor-pointer">
                  <Calculator className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} /> Consultar pH &amp; Hidrólise
                </button>
              )}
            </div>
          ))}
        </div>
      </PppInfoCardWrapper>
    </div>
  );
};
