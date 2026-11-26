import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  estruturarCondicoesEspecificas,
  traduzirIntervaloBbch,
} from '../../features/ppp-consulta/ppp-prescricao-detalhes.helper.ts';
import {
  classificarAlvoBiologico,
  normalizarNomeCientificoInimigo,
  resolverNomeInimigoDaterra,
} from '../etl/daterra-pest-taxonomy.service.ts';

describe('Taxonomia Canónica de Inimigos & Detalhes Fenológicos/Condições', () => {
  it('normaliza nome científico de inimigos, resolve sinónimos e limpa artefactos EPPO', () => {
    assert.equal(normalizarNomeCientificoInimigo('Guignardia bidwellii (Ellis) Viala & Ravaz'), 'phyllosticta ampelicida');
    assert.equal(resolverNomeInimigoDaterra('Guignardia bidwellii', 'black-rot'), 'Podridão-negra');
    assert.equal(resolverNomeInimigoDaterra('Cydia pomonella', 'bicho-da-maçã'), 'Bichado-da-fruta');
    assert.equal(resolverNomeInimigoDaterra('Venturia pyrina', 'Pedrado'), 'Pedrado-da-pereira');
    assert.equal(resolverNomeInimigoDaterra('Taphrina deformans', 'lepra'), 'Lepra-do-pessegueiro');
    assert.equal(resolverNomeInimigoDaterra('Unknown sp.', 'podridão dos frutos (="Black-rot")'), 'Podridão dos frutos');
  });

  it('traduz intervalos BBCH para descrição fenológica legível em PT-PT', () => {
    const bbch = traduzirIntervaloBbch('Aplicar preventivamente entre BBCH 14-81.');
    assert.equal(bbch.faixaBbch, 'BBCH 14–81');
    assert.ok(bbch.resumoFenologico.includes('desenvolvimento foliar'));
    assert.ok(bbch.resumoFenologico.includes('maturação do fruto'));
  });

  it('estrutura condições específicas SIFITO em blocos agronómicos, SPe e operacionais', () => {
    const res = estruturarCondicoesEspecificas(
      'Manter zona tampão de 10 m às linhas de água (SPe3); Utilizar luvas adequadas durante a aplicação; Alternar com outros grupos químicos.',
    );
    assert.equal(res.ambientaisSpe.length, 1);
    assert.equal(res.operacionais.length, 1);
    assert.equal(res.agronomicas.length, 1);
  });

  it('classifica alvos biológicos para evitar misturar pragas com fungicidas', () => {
    assert.equal(classificarAlvoBiologico('Scaphoideus titanus', 'Cicadela-da-vinha'), 'PRAGA_INSETO_ACARO');
    assert.equal(classificarAlvoBiologico('Colomerus vitis', 'Erinose-da-videira / Eriofídeo-da-videira'), 'PRAGA_INSETO_ACARO');
    assert.equal(classificarAlvoBiologico('Plasmopara viticola', 'Míldio da videira'), 'DOENCA_FUNGICA_BACTERIANA');
    assert.equal(classificarAlvoBiologico('Conyza bonariensis', 'Avoadinha'), 'INFESTANTE');
    assert.equal(classificarAlvoBiologico('Meloidogyne spp.', 'Nemátodos-das-galhas-radiculares'), 'MOLUSCO_NEMATODO');
  });
});
