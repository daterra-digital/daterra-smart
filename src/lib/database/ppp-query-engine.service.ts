import type { EtlAtribuicaoLegal } from '../etl/etl-orchestrator.service.ts';
import {
  getDisclaimerParaRisco,
  type NivelRiscoLegal,
} from '../governance/legal-attribution.service.ts';
import type {
  EcotoxicologiaEfsa,
  LmrComunitario,
  ParametrosFisicoQuimicos,
} from '../models/enriquecimento-cientifico.schema.ts';
import type { DimensaoIdentidadeProduto } from '../models/identidade-core.schema.ts';
import type { ColecaoStewardship } from '../models/stewardship-learning.schema.ts';
import type { PppDatabaseRepository } from './ppp-database.repository.ts';

export type SeveridadeAlerta = 'INFO' | 'ATENCAO' | 'BLOQUEIO';
export type ClassificacaoAbelhas = 'ALTA_TOXICIDADE' | 'MODERADA' | 'BAIXA';
export type ClassificacaoLixiviacao = 'ELEVADO' | 'TRANSICAO' | 'BAIXO';

export interface AvaliacaoAgronomicaInput {
  readonly apv_acm: string;
  readonly eppo_code: string;
  readonly ph_calda_alvo?: number;
  readonly data_avaliacao?: Date;
}

export interface AlertaAgronomico {
  readonly codigo: string;
  readonly severidade: SeveridadeAlerta;
  readonly mensagem: string;
}

export interface AvaliacaoSubstanciaPpp {
  readonly nome_comum_iso: string;
  readonly cas_number: string | null;
  readonly lmr_vigente: LmrComunitario | null;
  readonly parametros_fisico_quimicos: ParametrosFisicoQuimicos | null;
  readonly ecotoxicologia: EcotoxicologiaEfsa | null;
  readonly classificacao_abelhas: ClassificacaoAbelhas | null;
  readonly classificacao_lixiviacao: ClassificacaoLixiviacao | null;
}

export interface ParecerTecnicoPpp {
  readonly produto: DimensaoIdentidadeProduto;
  readonly eppo_code: string;
  readonly data_avaliacao: string;
  readonly avaliacoes_substancias: AvaliacaoSubstanciaPpp[];
  readonly alertas: AlertaAgronomico[];
  readonly nivel_risco_global: NivelRiscoLegal;
  readonly disclaimer_legal: string;
  readonly atribuicoes_legais: EtlAtribuicaoLegal[];
  readonly stewardship: ColecaoStewardship;
}

const COPPER_CAS_NUMBERS = new Set([
  '1332-40-7',
  '20427-59-2',
  '7758-98-7',
  '1317-39-1',
]);

function isCopperCompound(
  nomeComercial: string,
  nomeIso: string,
  casNumber: string | null,
): boolean {
  if (casNumber && COPPER_CAS_NUMBERS.has(casNumber)) {
    return true;
  }
  const combined = `${nomeComercial} ${nomeIso}`.toLowerCase();
  return /cobre|c[uú]prico|bordalesa|copper/.test(combined);
}

function classifyBees(ld50: number): ClassificacaoAbelhas {
  if (ld50 < 2) return 'ALTA_TOXICIDADE';
  if (ld50 <= 11) return 'MODERADA';
  return 'BAIXA';
}

function classifyLeaching(gus: number): ClassificacaoLixiviacao {
  if (gus > 2.8) return 'ELEVADO';
  if (gus >= 1.8) return 'TRANSICAO';
  return 'BAIXO';
}

function selectActiveLmr(
  lmrs: readonly LmrComunitario[],
  dataAvaliacao: Date,
): LmrComunitario | null {
  const targetTime = dataAvaliacao.getTime();
  const eligible = lmrs.filter(
    (item) => item.data_entrada_vigor.getTime() <= targetTime,
  );
  if (eligible.length === 0) {
    return null;
  }
  eligible.sort(
    (a, b) => b.data_entrada_vigor.getTime() - a.data_entrada_vigor.getTime(),
  );
  return eligible[0];
}

function deriveGlobalRisk(alertas: readonly AlertaAgronomico[]): NivelRiscoLegal {
  if (alertas.some((a) => a.severidade === 'BLOQUEIO')) return 'CRITICO';
  if (alertas.some((a) => a.severidade === 'ATENCAO')) return 'ALTO';
  return 'BAIXO';
}

/**
 * Motor determinístico offline-first para avaliação agronómica e conformidade legal
 * de um produto fitofarmacêutico para uma cultura (EPPO) e pH de calda.
 */
export function avaliarProdutoParaCultura(
  repo: PppDatabaseRepository,
  input: AvaliacaoAgronomicaInput,
): ParecerTecnicoPpp {
  const normalizedApv = input.apv_acm.trim().toUpperCase();
  const produto = repo
    .getAllProdutos()
    .find((p) => p.apv_acm.trim().toUpperCase() === normalizedApv);

  if (!produto) {
    throw new Error(
      `Produto fitofarmacêutico "${input.apv_acm}" não encontrado no repositório local PPP.`,
    );
  }

  const eppoCode = input.eppo_code.trim().toUpperCase();
  const dataAvaliacao = input.data_avaliacao ?? new Date();
  const alertas: AlertaAgronomico[] = [];
  const avaliacoesSubstancias: AvaliacaoSubstanciaPpp[] = [];

  for (const item of produto.substancias_ativas) {
    const cas = item.substancia.cas_number ?? null;
    const lmrVigente = cas
      ? selectActiveLmr(repo.getLmrsByCasAndEppo(cas, eppoCode), dataAvaliacao)
      : null;
    const params = cas ? (repo.getParametrosByCas(cas) ?? null) : null;
    const eco = cas ? (repo.getEcotoxicologiaByCas(cas) ?? null) : null;

    const classAbelhas = eco ? classifyBees(eco.apis_tox_ld50) : null;
    const classLixiviacao = eco ? classifyLeaching(eco.indice_gus) : null;

    if (
      input.ph_calda_alvo !== undefined &&
      input.ph_calda_alvo < 6.0 &&
      isCopperCompound(produto.nome_comercial, item.substancia.nome_comum_iso, cas)
    ) {
      alertas.push({
        codigo: 'EXCECAO_CUPRICA_PH',
        severidade: 'BLOQUEIO',
        mensagem: `Proibida a acidificação da calda abaixo de pH 6,0 (pH atual: ${input.ph_calda_alvo.toFixed(1)}) em formulações cúpricas devido ao risco severo de fitotoxicidade por solubilização de Cu2+.`,
      });
    }

    if (eco && eco.apis_tox_ld50 < 2) {
      alertas.push({
        codigo: 'RISCO_POLINIZADORES',
        severidade: eco.apis_tox_ld50 < 0.5 ? 'BLOQUEIO' : 'ATENCAO',
        mensagem: `Toxicidade elevada para abelhas (LD50 = ${eco.apis_tox_ld50} µg/abelha). Respeitar interdição em floração.`,
      });
    }

    if (eco && eco.indice_gus > 2.8) {
      alertas.push({
        codigo: 'RISCO_LIXIVIACAO',
        severidade: 'ATENCAO',
        mensagem: `Elevado potencial de lixiviação (GUS = ${eco.indice_gus}). Adotar medidas de proteção das águas subterrâneas.`,
      });
    }

    avaliacoesSubstancias.push({
      nome_comum_iso: item.substancia.nome_comum_iso,
      cas_number: cas,
      lmr_vigente: lmrVigente,
      parametros_fisico_quimicos: params,
      ecotoxicologia: eco,
      classificacao_abelhas: classAbelhas,
      classificacao_lixiviacao: classLixiviacao,
    });
  }

  const nivelRiscoGlobal = deriveGlobalRisk(alertas);

  return {
    produto,
    eppo_code: eppoCode,
    data_avaliacao: dataAvaliacao.toISOString(),
    avaliacoes_substancias: avaliacoesSubstancias,
    alertas,
    nivel_risco_global: nivelRiscoGlobal,
    disclaimer_legal: getDisclaimerParaRisco(nivelRiscoGlobal),
    atribuicoes_legais: repo.getAtribuicoesLegaisAtivas(),
    stewardship: repo.getStewardship(),
  };
}
