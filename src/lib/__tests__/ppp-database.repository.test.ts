import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PppDatabaseRepository } from '../database/ppp-database.repository.ts';
import type { EtlBatchEnvelope } from '../etl/etl-orchestrator.service.ts';
import type {
  EcotoxicologiaEfsa,
  LmrComunitario,
} from '../models/enriquecimento-cientifico.schema.ts';

describe('PPP Database Repository — Upsert Idempotente & Auditoria (Tarefa 4.1)', () => {
  it('1. Garante idempotência em ingestões repetidas de LMRs (mesmo dia UTC) e Ecotoxicologia EFSA', () => {
    const repo = new PppDatabaseRepository();

    const lmrEnvelopeV1: EtlBatchEnvelope<LmrComunitario> = {
      source_id: 'eu-pesticides-mrl',
      status: 'SUCESSO',
      executado_em: '2026-11-22T10:00:00.000Z',
      duracao_ms: 42,
      registos_validos: 1,
      registos_quarentena: 0,
      dados: [
        {
          cas_number: '1332-40-7',
          eppo_code: 'VITVI',
          lmr_mg_kg: 0.05,
          data_entrada_vigor: new Date('2026-01-15T00:00:00.000Z'),
        },
      ],
      atribuicao_legal: {
        texto_atribuicao:
          '© European Union, Comissão Europeia — DG SANTE (EU Pesticides Database: MRLs), reutilizado ao abrigo da licença CC-BY 4.0.',
        referencia_apa:
          'Comissão Europeia - DG SANTE (2026). EU Pesticides Database - MRL.',
      },
    };

    const lmrEnvelopeV2: EtlBatchEnvelope<LmrComunitario> = {
      ...lmrEnvelopeV1,
      executado_em: '2026-11-22T12:00:00.000Z',
      dados: [
        {
          cas_number: '1332-40-7',
          eppo_code: 'VITVI',
          lmr_mg_kg: 0.02,
          data_entrada_vigor: new Date('2026-01-15T23:30:00.000Z'),
        },
      ],
    };

    repo.ingestLmrEnvelope(lmrEnvelopeV1);
    repo.ingestLmrEnvelope(lmrEnvelopeV2);

    const lmrs = repo.getLmrsByCasAndEppo('1332-40-7', 'vitvi');
    assert.equal(lmrs.length, 1);
    assert.equal(lmrs[0].lmr_mg_kg, 0.02);

    const efsaV1: EtlBatchEnvelope<EcotoxicologiaEfsa> = {
      source_id: 'efsa-openfoodtox',
      status: 'SUCESSO',
      executado_em: '2026-11-22T10:05:00.000Z',
      duracao_ms: 30,
      registos_validos: 1,
      registos_quarentena: 0,
      dados: [
        {
          cas_number: '1332-40-7',
          adi: 0.15,
          arfd: 0.2,
          aoel: 0.08,
          apis_tox_ld50: 100,
          indice_gus: -0.45,
        },
      ],
      atribuicao_legal: {
        texto_atribuicao:
          'Fonte: EFSA OpenFoodTox 3.0 (European Food Safety Authority), disponibilizado sob licença CC-BY 4.0.',
        referencia_apa: 'EFSA (2026). OpenFoodTox 3.0.',
      },
    };

    const efsaV2: EtlBatchEnvelope<EcotoxicologiaEfsa> = {
      ...efsaV1,
      executado_em: '2026-11-22T12:05:00.000Z',
      dados: [
        {
          ...efsaV1.dados[0],
          apis_tox_ld50: 120,
        },
      ],
    };

    repo.ingestEcotoxicologiaEnvelope(efsaV1);
    repo.ingestEcotoxicologiaEnvelope(efsaV2);

    const eco = repo.getEcotoxicologiaByCas('1332-40-7');
    assert.ok(eco);
    assert.equal(eco.apis_tox_ld50, 120);
  });

  it('2. Preserva histórico de auditoria e atribuições legais ativas da Comissão Europeia e EFSA', () => {
    const repo = new PppDatabaseRepository();

    repo.ingestLmrEnvelope({
      source_id: 'eu-pesticides-mrl',
      status: 'PARCIAL',
      executado_em: '2026-11-22T14:00:00.000Z',
      duracao_ms: 15,
      registos_validos: 1,
      registos_quarentena: 1,
      dados: [],
      atribuicao_legal: {
        texto_atribuicao: 'Comissão Europeia — DG SANTE (CC-BY 4.0)',
        referencia_apa: null,
      },
    });

    repo.ingestEcotoxicologiaEnvelope({
      source_id: 'efsa-openfoodtox',
      status: 'SUCESSO',
      executado_em: '2026-11-22T14:01:00.000Z',
      duracao_ms: 18,
      registos_validos: 2,
      registos_quarentena: 0,
      dados: [],
      atribuicao_legal: {
        texto_atribuicao: 'EFSA OpenFoodTox 3.0 (CC-BY 4.0)',
        referencia_apa: null,
      },
    });

    const historico = repo.getHistoricoIngestao();
    assert.equal(historico.length, 2);
    assert.equal(historico[0].registos_quarentena, 1);
    assert.equal(historico[1].source_id, 'efsa-openfoodtox');

    const atribuicoes = repo.getAtribuicoesLegaisAtivas();
    assert.equal(atribuicoes.length, 2);
    assert.ok(
      atribuicoes.some((a) => a.texto_atribuicao?.includes('Comissão Europeia')),
    );
    assert.ok(atribuicoes.some((a) => a.texto_atribuicao?.includes('EFSA')));
  });
});
