import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  normalizarNomeCientifico,
  resolverNomeCulturaDaterra,
} from '../etl/daterra-crop-taxonomy.service.ts';
import { parsePpdbAtoZIndex } from '../etl/extractors/ppdb-aeru-live.harvester.ts';

describe('Taxonomia Canónica por Nome Científico & Índice PPDB A-Z', () => {
  it('normaliza nomes científicos removendo autores botânicos e resolve sinónimos', () => {
    assert.equal(normalizarNomeCientifico('Malus domestica Borkh.'), 'malus domestica');
    assert.equal(normalizarNomeCientifico('Prunus dulcis (Mill.) D.A.Webb'), 'prunus dulcis');
    assert.equal(resolverNomeCulturaDaterra('Malus domestica Borkh.', 'macieira'), 'Macieira');
    assert.equal(resolverNomeCulturaDaterra('Prunus amygdalus', 'amêndoa'), 'Amendoeira');
    assert.equal(resolverNomeCulturaDaterra('Lycopersicon esculentum L.', 'tomate'), 'Tomateiro');
    assert.equal(resolverNomeCulturaDaterra('Ribes rubrum L.', 'groselheira'), 'Groselheira-vermelha');
  });

  it('capitaliza fallback PT-PT quando o nome científico não está no dicionário', () => {
    assert.equal(resolverNomeCulturaDaterra('Ficus carica L.', 'figueira'), 'Figueira');
  });

  it('extrai mapeamento nome -> Reports/{id}.htm de atoz.htm da PPDB', () => {
    const html = '<a href="Reports/605.htm">Sulfur</a><a href="Reports/258.htm">Dithianon</a>';
    const map = parsePpdbAtoZIndex(html);
    assert.equal(map.get('sulfur'), 'https://sitem.herts.ac.uk/aeru/ppdb/en/Reports/605.htm');
    assert.equal(map.get('dithianon'), 'https://sitem.herts.ac.uk/aeru/ppdb/en/Reports/258.htm');
  });
});
