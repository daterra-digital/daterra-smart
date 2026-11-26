import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AgriguideUuidSchema,
  ApvAcmSchema,
  CasNumberSchema,
  DimensaoIdentidadeProdutoSchema,
  EppoCodeSchema,
  resolverGrafoIdentidade,
  type DimensaoIdentidadeProduto,
} from '../models/identidade-core.schema.ts';

describe('MDM Dimensao_Identidade — Schemas Core & Grafo Híbrido (Tarefa 2.1)', () => {
  it('1. Valida códigos EPPO (5-6 letras maiúsculas) e rejeita formatações inválidas', () => {
    assert.equal(EppoCodeSchema.safeParse('VITVI').success, true);
    assert.equal(EppoCodeSchema.safeParse('PLASVI').success, true);

    assert.equal(EppoCodeSchema.safeParse('vitvi').success, false);
    assert.equal(EppoCodeSchema.safeParse('VITI').success, false);
    assert.equal(EppoCodeSchema.safeParse('PLASVID').success, false);
    assert.equal(EppoCodeSchema.safeParse('VITV1').success, false);
  });

  it('2. Valida CAS Numbers padrão e rejeita formatos incorretos', () => {
    assert.equal(CasNumberSchema.safeParse('1332-40-7').success, true);
    assert.equal(CasNumberSchema.safeParse('1071-83-6').success, true);

    assert.equal(CasNumberSchema.safeParse('1332407').success, false);
    assert.equal(CasNumberSchema.safeParse('1-40-7').success, false);
    assert.equal(CasNumberSchema.safeParse('1332-40-77').success, false);
    assert.equal(CasNumberSchema.safeParse('ABC-40-7').success, false);
  });

  it('3. Valida APV/ACM, Agriguide UUID v4 e DimensaoIdentidadeProdutoSchema completo', () => {
    assert.equal(ApvAcmSchema.safeParse('APV 3942').success, true);
    assert.equal(ApvAcmSchema.safeParse('   ').success, false);

    const validUuidV4 = '550e8400-e29b-41d4-a716-446655440000';
    assert.equal(AgriguideUuidSchema.safeParse(validUuidV4).success, true);
    assert.equal(AgriguideUuidSchema.safeParse('nao-e-uuid').success, false);

    const produtoValido: DimensaoIdentidadeProduto = {
      apv_acm: 'APV 3942',
      agriguide_uuid: validUuidV4,
      nome_comercial: 'Cobre DATERRA 50 WP',
      substancias_ativas: [
        {
          substancia: {
            id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
            nome_comum_iso: 'Oxicloreto de cobre',
            cas_number: '1332-40-7',
            estado_aprovacao_ue: 'CANDIDATA_SUBSTITUICAO',
          },
          concentracao: 500,
          unidade_concentracao: 'g/kg',
        },
      ],
    };

    const parsed = DimensaoIdentidadeProdutoSchema.safeParse(produtoValido);
    assert.equal(parsed.success, true);
  });

  it('4. Resolve pesquisa cruzada no grafo de identidade por CAS Number', () => {
    const produtos: DimensaoIdentidadeProduto[] = [
      {
        apv_acm: 'APV 3942',
        nome_comercial: 'Cobre Forte 50',
        substancias_ativas: [
          {
            substancia: {
              id_interno: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
              nome_comum_iso: 'Oxicloreto de cobre',
              cas_number: '1332-40-7',
              estado_aprovacao_ue: 'CANDIDATA_SUBSTITUICAO',
            },
            concentracao: 500,
            unidade_concentracao: 'g/kg',
          },
        ],
      },
      {
        apv_acm: 'ACM 1204',
        nome_comercial: 'Enxofre Fluido',
        substancias_ativas: [
          {
            substancia: {
              id_interno: '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed',
              nome_comum_iso: 'Enxofre',
              cas_number: '7704-34-9',
              estado_aprovacao_ue: 'APROVADA',
            },
            concentracao: 800,
            unidade_concentracao: 'g/L',
          },
        ],
      },
    ];

    const encontrados = resolverGrafoIdentidade(produtos, '1332-40-7');
    assert.equal(encontrados.length, 1);
    assert.equal(encontrados[0].apv_acm, 'APV 3942');

    const casInvalido = resolverGrafoIdentidade(produtos, 'invalido');
    assert.deepEqual(casInvalido, []);
  });
});
