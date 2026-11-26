import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EcotoxicologiaEfsaSchema,
  LmrComunitarioSchema,
  ModoAcaoSchema,
  ParametrosFisicoQuimicosSchema,
} from '../models/enriquecimento-cientifico.schema.ts';

describe('MDM Enriquecimento Científico Global (Tarefa 2.2)', () => {
  it('1. Valida ModoAcaoSchema (FRAC/IRAC/HRAC) e rejeita risco inválido', () => {
    const valido = ModoAcaoSchema.safeParse({
      codigo_moa: 'FRAC M01',
      grupo_quimico: 'Inorgânicos (Cobre)',
      risco_resistencia: 'BAIXO',
    });
    assert.equal(valido.success, true);

    const invalido = ModoAcaoSchema.safeParse({
      codigo_moa: 'FRAC M01',
      grupo_quimico: 'Inorgânicos',
      risco_resistencia: 'CRITICO',
    });
    assert.equal(invalido.success, false);
  });

  it('2. Valida ParametrosFisicoQuimicosSchema e rejeita pH fora de [0, 14], pH invertido ou dt50 negativo', () => {
    const valido = ParametrosFisicoQuimicosSchema.safeParse({
      cas_number: '1071-83-6',
      pka: 2.34,
      solubilidade_mg_l: 10500,
      dt50_solo_dias: 15.2,
      ph_ideal_min: 4.5,
      ph_ideal_max: 6.5,
    });
    assert.equal(valido.success, true);

    const phNegativo = ParametrosFisicoQuimicosSchema.safeParse({
      cas_number: '1071-83-6',
      solubilidade_mg_l: 10500,
      dt50_solo_dias: 15.2,
      ph_ideal_min: -1,
    });
    assert.equal(phNegativo.success, false);

    const phAcimaDe14 = ParametrosFisicoQuimicosSchema.safeParse({
      cas_number: '1071-83-6',
      solubilidade_mg_l: 10500,
      dt50_solo_dias: 15.2,
      ph_ideal_max: 14.5,
    });
    assert.equal(phAcimaDe14.success, false);

    const phInvertido = ParametrosFisicoQuimicosSchema.safeParse({
      cas_number: '1071-83-6',
      solubilidade_mg_l: 10500,
      dt50_solo_dias: 15.2,
      ph_ideal_min: 8.0,
      ph_ideal_max: 5.5,
    });
    assert.equal(phInvertido.success, false);

    const dt50Negativo = ParametrosFisicoQuimicosSchema.safeParse({
      cas_number: '1071-83-6',
      solubilidade_mg_l: 10500,
      dt50_solo_dias: -3,
    });
    assert.equal(dt50Negativo.success, false);
  });

  it('3. Valida EcotoxicologiaEfsaSchema aceitando índice GUS negativo e rejeitando toxicidade negativa', () => {
    const valido = EcotoxicologiaEfsaSchema.safeParse({
      cas_number: '1332-40-7',
      adi: 0.15,
      arfd: 0.2,
      aoel: 0.08,
      apis_tox_ld50: 12.1,
      indice_gus: -0.45,
    });
    assert.equal(valido.success, true);

    const toxNegativa = EcotoxicologiaEfsaSchema.safeParse({
      cas_number: '1332-40-7',
      adi: 0.15,
      arfd: 0.2,
      aoel: 0.08,
      apis_tox_ld50: -5,
      indice_gus: 1.2,
    });
    assert.equal(toxNegativa.success, false);
  });

  it('4. Valida LmrComunitarioSchema aceitando decimais válidos e rejeitando LMR negativo', () => {
    const lmrDecimal = LmrComunitarioSchema.safeParse({
      cas_number: '1332-40-7',
      eppo_code: 'VITVI',
      lmr_mg_kg: 0.01,
      data_entrada_vigor: new Date(2026, 0, 15),
    });
    assert.equal(lmrDecimal.success, true);

    const lmrNegativo = LmrComunitarioSchema.safeParse({
      cas_number: '1332-40-7',
      eppo_code: 'VITVI',
      lmr_mg_kg: -0.01,
      data_entrada_vigor: new Date(2026, 0, 15),
    });
    assert.equal(lmrNegativo.success, false);
  });
});
