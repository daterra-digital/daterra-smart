import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { EppoGdapiExtractor } from '../etl/extractors/eppo-gdapi.extractor.ts';
import {
  EcotoxicologiaEfsaSchema,
  FichaExplicativaTecnicaSchema,
} from '../models/enriquecimento-cientifico.schema.ts';
import { DimensaoIdentidadeProdutoSchema } from '../models/identidade-core.schema.ts';
import {
  DefinicaoEpiSchema,
  PrescricaoNacionalSchema,
} from '../models/prescricao-nacional.schema.ts';

describe('MDM Prescrição Nacional, Equivalente Puro, Ficha Técnica & EPPO PT (Expansão)', () => {
  it('1. Valida PrescricaoNacionalSchema indexada por estado_membro (PT) e DefinicaoEpiSchema', () => {
    const epi = DefinicaoEpiSchema.safeParse({
      codigo_epi: 'EPI-LU-01',
      nome_curto: 'Luvas nitrilo EN 374',
      fase_operacional: 'PREPARACAO',
      descricao_detalhada: 'Usar luvas resistentes a produtos químicos durante a preparação da calda.',
    });
    assert.equal(epi.success, true);

    const prescricaoValida = PrescricaoNacionalSchema.safeParse({
      estado_membro: 'pt',
      apv_acm: 'APV 3942',
      eppo_cultura: 'VITVI',
      eppo_inimigo: 'PLASVI',
      dose_autorizada: '2,5 kg/ha',
      nota_validade_pais_3d: 'Em Portugal (DGAV), aplicável apenas sobre área tratada; validar LWA/TRV no rótulo.',
      max_aplicacoes: 3,
      intervalo_minimo_dias: 7,
      estadios_bbch: 'BBCH 15-79',
      intervalo_seguranca_dias: 21,
      intervalo_reentrada_horas: 24,
      zona_tampao_spe3_metros: 10,
      restricao_abelhas_spe8: 'Perigoso para abelhas. Não aplicar durante a floração.',
      codigos_epi: ['EPI-LU-01'],
    });
    assert.equal(prescricaoValida.success, true);
    if (prescricaoValida.success) {
      assert.equal(prescricaoValida.data.estado_membro, 'PT');
    }
  });

  it('2. Valida equivalente em elemento puro no produto e FichaExplicativaTecnicaSchema', () => {
    const produto = DimensaoIdentidadeProdutoSchema.safeParse({
      apv_acm: 'APV 3942',
      nome_comercial: 'Cobre DATERRA 50 WP',
      tipo_autorizacao: 'APV',
      titular: 'DATERRA Agro',
      mobilidade_planta: 'CONTACTO',
      autorizado_drone_uav: false,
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
          equivalente_elemento_puro: 298,
          unidade_elemento_puro: 'g/kg Cu',
        },
      ],
    });
    assert.equal(produto.success, true);

    const ficha = FichaExplicativaTecnicaSchema.safeParse({
      o_que_e: 'Índice de lixiviação GUS.',
      porque_importa: 'Avalia o risco de contaminação de aquíferos.',
      o_que_fazer: 'Respeitar zonas tampão junto a cursos de água.',
    });
    assert.equal(ficha.success, true);

    const eco = EcotoxicologiaEfsaSchema.safeParse({
      cas_number: '1332-40-7',
      adi: 0.15,
      arfd: 0.2,
      aoel: 0.08,
      apis_tox_ld50: 12.1,
      indice_gus: -0.45,
      ecotox_aquatica_lc50_mg_l: 0.42,
      ficha_explicativa: ficha.success ? ficha.data : undefined,
    });
    assert.equal(eco.success, true);
  });

  it('3. Extrai nomes portugueses (lang_iso: "pt") e pragas associadas da EPPO v2', async () => {
    const originalFetch = globalThis.fetch;

    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/names')) {
        return new Response(
          JSON.stringify([
            { lang_iso: 'en', fullname: 'Grapevine', preferred: true },
            { lang_iso: 'pt', fullname: 'Vinha', preferred: false },
            { lang_iso: 'pt', fullname: 'Videira', preferred: true },
          ]),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify([
          { eppocode: 'plasvi', prefname: 'Plasmopara viticola', class_id: 1, class_label: 'Major' },
        ]),
        { status: 200 },
      );
    }) as typeof fetch;

    try {
      const extractor = new EppoGdapiExtractor({
        apiToken: 'eppo-test-token',
        resiliencia: { maxRetries: 1, baseDelayMs: 1 },
      });

      const nomesPt = await extractor.extrairNomesPortugueses('VITVI');
      assert.deepEqual(nomesPt, ['Videira', 'Vinha']);

      const pragas = await extractor.extrairPragasAssociadas('VITVI');
      assert.equal(pragas.length, 1);
      assert.equal(pragas[0].eppocode, 'PLASVI');
      assert.equal(pragas[0].prefname, 'Plasmopara viticola');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
