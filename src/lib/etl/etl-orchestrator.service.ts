import {
  gerarReferenciaBibliograficaAPA,
  getAtribuicaoParaEcra,
} from '../governance/legal-attribution.service.ts';
import type { IDataExtractor } from './extractor.interface.ts';

export type EtlExecutionStatus = 'SUCESSO' | 'PARCIAL' | 'FALHA';

export interface EtlAtribuicaoLegal {
  readonly texto_atribuicao: string | null;
  readonly referencia_apa: string | null;
}

export interface EtlBatchEnvelope<T> {
  readonly source_id: string;
  readonly status: EtlExecutionStatus;
  readonly executado_em: string;
  readonly duracao_ms: number;
  readonly registos_validos: number;
  readonly registos_quarentena: number;
  readonly dados: T[];
  readonly atribuicao_legal: EtlAtribuicaoLegal;
  readonly erro?: string;
}

interface QuarantineReporter {
  getLastQuarantinedCount(): number;
}

function hasQuarantineReporter(
  extractor: IDataExtractor<unknown>,
): extractor is IDataExtractor<unknown> & QuarantineReporter {
  return (
    'getLastQuarantinedCount' in extractor &&
    typeof extractor.getLastQuarantinedCount === 'function'
  );
}

function buildAtribuicaoLegal(sourceId: string, now: Date): EtlAtribuicaoLegal {
  const textos = getAtribuicaoParaEcra([sourceId]);
  return {
    texto_atribuicao: textos[0] ?? null,
    referencia_apa: gerarReferenciaBibliograficaAPA(sourceId, now),
  };
}

/**
 * Executa um extrator ETL individual com medição de telemetria,
 * contabilização de quarentena, isolamento de falhas e atribuição legal automática.
 */
export async function executarPipelineEtl<T>(
  extractor: IDataExtractor<T>,
): Promise<EtlBatchEnvelope<T>> {
  const sourceId = extractor.getDataSourceId();
  const inicioMs = performance.now();
  const dataExecucao = new Date();
  const atribuicaoLegal = buildAtribuicaoLegal(sourceId, dataExecucao);

  try {
    const dados = await extractor.extrairDados();
    const duracaoMs = Math.max(0, Math.round(performance.now() - inicioMs));
    const registosQuarentena = hasQuarantineReporter(extractor)
      ? extractor.getLastQuarantinedCount()
      : 0;

    const status: EtlExecutionStatus =
      registosQuarentena > 0
        ? dados.length > 0
          ? 'PARCIAL'
          : 'FALHA'
        : 'SUCESSO';

    return {
      source_id: sourceId,
      status,
      executado_em: dataExecucao.toISOString(),
      duracao_ms: duracaoMs,
      registos_validos: dados.length,
      registos_quarentena: registosQuarentena,
      dados,
      atribuicao_legal: atribuicaoLegal,
    };
  } catch (error) {
    const duracaoMs = Math.max(0, Math.round(performance.now() - inicioMs));
    const mensagemErro =
      error instanceof Error ? error.message : String(error);

    return {
      source_id: sourceId,
      status: 'FALHA',
      executado_em: dataExecucao.toISOString(),
      duracao_ms: duracaoMs,
      registos_validos: 0,
      registos_quarentena: 0,
      dados: [],
      atribuicao_legal: atribuicaoLegal,
      erro: mensagemErro,
    };
  }
}

/**
 * Executa sequencialmente um lote de extratores ETL com isolamento total de falhas por fonte.
 */
export async function executarLotePipelines(
  extractors: readonly IDataExtractor<unknown>[],
): Promise<EtlBatchEnvelope<unknown>[]> {
  const resultados: EtlBatchEnvelope<unknown>[] = [];

  for (const extractor of extractors) {
    const envelope = await executarPipelineEtl(extractor);
    resultados.push(envelope);
  }

  return resultados;
}
