import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeSubstanceNameForPubChem } from '../etl/extractors/pubchem-ppdb.connector.ts';
import { parseSifitoUsoRow, parseSifitoUsoRows } from '../etl/extractors/sifito-portal.harvester.ts';
import { parseSaSinSubstancias } from '../etl/extractors/sifito-row-parser.helper.ts';

describe('SIFITO Usos Autorizados (/tools/divulgacaousos_read) & Resolução CAS PubChem', () => {
  it('faz parsing determinístico de uso autorizado SIFITO com IsIr, Dose e Condições', () => {
    const uso = parseSifitoUsoRow({
      DesignCom: 'AZUFEGA 80 LA', TipoAutProd: 'AV', NumAutProd: '1487',
      NomeCultura: 'Abacateiro', NomeCientCult: 'Persea americana', Oeppcult: 'PEBAM',
      NomeInimigo: 'Ácaros-tetraniquídeos', NomeCientInim: 'Tetranychus sp.', Oeppinim: 'TETRSP',
      Concentracao: '0,2 - 0,5 L/hL', VolumeCalda: '700 - 1000 L/ha', Dose: '1,4 - 5 L/ha',
      'NºMaxAplic': '6 / 7 - 15', IsIr: '21 / 24', 'ÉpocaAplic': 'BBCH 01-69',
      'Condições': 'Manter 20 metros de zona tampão às linhas de água.',
    }, '22/11/2026');

    assert.ok(uso);
    assert.equal(uso.apv_acm, 'AV 1487');
    assert.equal(uso.dose_solo_ga_min, 1.4);
    assert.equal(uso.dose_solo_ga_max, 5);
    assert.equal(uso.intervalo_seguranca_dias, 21);
    assert.equal(uso.intervalo_reentrada_horas, 24);
    assert.equal(uso.zona_tampao_spe3_metros, 20);
  });

  it('preserva unidade L/10m², concentração null, múltiplos Oeppinim e vírgulas IUPAC em SaSin', () => {
    const usos = parseSifitoUsoRows({
      TipoAutProd: 'AV', NumAutProd: '2083', Funcao: 'Inseticida/acaricida',
      Oeppcult: 'CUUMA', Oeppinim: 'BEMITA; TRIAVA',
      Concentracao: '', VolumeCalda: '0,5 - 1 L/10m2', Dose: '7,5 - 19 mL/10m2',
      'NºMaxAplic': '4 / 7 - ', IsIr: '1 / -',
    }, '22/11/2026');

    assert.equal(usos.length, 2);
    assert.equal(usos[0].funcao, 'Acaricida, Inseticida');
    assert.equal(usos[0].volume_calda_min_l_ha, 0.5);
    assert.equal(usos[0].volume_calda_max_l_ha, 1);
    assert.equal(usos[0].unidade_volume_calda, 'L/10m²');
    assert.equal(usos[0].concentracao_min, null);
    assert.equal(usos[0].dose_solo_ga_min, 7.5);
    assert.equal(usos[0].unidade_ga, 'mL/10m²');

    const subs = parseSaSinSubstancias('1,4-dimetilnaftaleno + ametoctradina', '100 g/L + 300 g/L', '', false);
    assert.deepEqual(subs.map((s) => s.substancia.nome_comum_iso), ['1,4-dimetilnaftaleno', 'ametoctradina']);
  });

  it('normaliza nomes de substâncias ativas PT para consulta PubChem', () => {
    assert.equal(normalizeSubstanceNameForPubChem('enxofre'), 'sulfur');
    assert.equal(normalizeSubstanceNameForPubChem('ditianão'), 'dithianon');
    assert.equal(normalizeSubstanceNameForPubChem('oxicloreto de cobre'), 'copper oxychloride');
  });
});
