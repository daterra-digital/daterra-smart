import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  agruparCulturasHomologadas,
  classificarGrupoCultura,
  CULTURAS_GRUPO_PAGE_SIZE,
  filtrarCulturasDoGrupo,
  paginarCulturasGrupo,
} from '../../features/ppp-consulta/ppp-culturas-grupos.helper.ts';

describe('Agrupamento de Culturas Homologadas, Pesquisa & Paginação (8/página)', () => {
  it('classifica culturas em grupos agronómicos PT-PT limpos e ordena alfabeticamente', () => {
    assert.equal(classificarGrupoCultura('Videira (Vitis vinifera)'), 'Vinha');
    assert.equal(classificarGrupoCultura('Oliveira (Olea europaea)'), 'Olival');
    assert.equal(classificarGrupoCultura('Macieira (Malus domestica)'), 'Fruteiras');
    assert.equal(classificarGrupoCultura('Tomateiro (Solanum lycopersicum)'), 'Hortícolas');
    assert.equal(classificarGrupoCultura('Trigo (Triticum aestivum)'), 'Cereais e Arvenses');
    assert.equal(classificarGrupoCultura('Relvados (Lawn plants)'), 'Ornamentais e Relvados');

    const grupos = agruparCulturasHomologadas([
      'Tomateiro (Solanum lycopersicum)',
      'Aboborinha (Cucurbita pepo)',
      'Videira (Vitis vinifera)',
      'Alface (Lactuca sativa)',
      'Tomateiro (Solanum lycopersicum)',
    ]);
    assert.deepEqual(grupos, [
      { grupo: 'Vinha', culturas: ['Videira (Vitis vinifera)'] },
      { grupo: 'Hortícolas', culturas: ['Aboborinha (Cucurbita pepo)', 'Alface (Lactuca sativa)', 'Tomateiro (Solanum lycopersicum)'] },
    ]);
  });

  it('filtra sem distinção de acentos/maiúsculas e pagina em blocos exatos de 8 culturas', () => {
    const lista = [
      'Abóbora', 'Acelga', 'Agrião', 'Aipo', 'Alface', 'Alho', 'Beringela', 'Cebola',
      'Cenoura', 'Couve-flor', 'Espinafre', 'Feijão', 'Melancia', 'Pepino', 'Pimento', 'Tomateiro', 'Zimbro-hortícola',
    ];
    assert.equal(CULTURAS_GRUPO_PAGE_SIZE, 8);
    assert.deepEqual(filtrarCulturasDoGrupo(lista, 'abobora'), ['Abóbora']);
    assert.deepEqual(filtrarCulturasDoGrupo(lista, 'agriao'), ['Agrião']);
    assert.deepEqual(filtrarCulturasDoGrupo(lista, 'FEIJAO'), ['Feijão']);

    const p1 = paginarCulturasGrupo(lista, 1);
    assert.equal(p1.items.length, 8);
    assert.equal(p1.start, 1);
    assert.equal(p1.end, 8);
    assert.equal(p1.totalPages, 3);

    const p3 = paginarCulturasGrupo(lista, 3);
    assert.deepEqual(p3.items, ['Zimbro-hortícola']);
    assert.equal(p3.start, 17);
    assert.equal(p3.end, 17);
  });
});
