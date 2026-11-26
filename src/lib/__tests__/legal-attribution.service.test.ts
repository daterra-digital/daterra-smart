import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  gerarReferenciaBibliograficaAPA,
  getAtribuicaoParaEcra,
  getDisclaimerParaRisco,
} from '../governance/legal-attribution.service.ts';

describe('Serviço de Governança & Atribuição Legal (Tarefa 1.2)', () => {
  it('1. Devolve disclaimers padronizados para todos os níveis de risco com prevalência do Rótulo Oficial', () => {
    const baixo = getDisclaimerParaRisco('BAIXO');
    const medio = getDisclaimerParaRisco('MEDIO');
    const alto = getDisclaimerParaRisco('ALTO');
    const critico = getDisclaimerParaRisco('CRITICO');

    assert.ok(baixo.includes('Rótulo Oficial'));
    assert.ok(medio.includes('produto fitofarmacêutico'));
    assert.ok(alto.includes('SIFITO'));
    assert.ok(critico.includes('RISCO CRÍTICO'));
    assert.ok(critico.includes('polinizadores'));
    assert.ok(critico.includes('AgriGuide / SIFITO'));
    assert.ok(critico.includes('prevalecem legalmente'));
  });

  it('2. Extrai atribuições legais válidas para UI e ignora IDs inexistentes ou duplicados sem falhar', () => {
    const result = getAtribuicaoParaEcra([
      'sifito-produtos',
      'fonte-inexistente',
      'eu-pesticides-mrl',
      'sifito-produtos',
      '',
    ]);

    assert.equal(result.length, 2);
    assert.ok(result[0].includes('SIFITO'));
    assert.ok(result[1].includes('CC-BY 4.0'));

    const emptyResult = getAtribuicaoParaEcra(['nao-existe-1', 'nao-existe-2']);
    assert.deepEqual(emptyResult, []);
  });

  it('3. Gera citação bibliográfica APA válida a partir da matriz canónica', () => {
    const dataAcesso = new Date(2026, 10, 22);
    const citation = gerarReferenciaBibliograficaAPA('eu-pesticides-mrl', dataAcesso);

    assert.equal(
      citation,
      'Comissão Europeia - DG SANTE (2026). EU Pesticides Database - MRL. Recuperado em 22/11/2026 de https://ec.europa.eu/food/plant/pesticides/eu-pesticides-database/start/screen/mrls',
    );
  });

  it('4. Devolve null na citação APA quando recebe sourceId inexistente ou data inválida', () => {
    const dataValida = new Date(2026, 10, 22);
    assert.equal(gerarReferenciaBibliograficaAPA('id-desconhecido', dataValida), null);
    assert.equal(gerarReferenciaBibliograficaAPA('sifito-produtos', new Date('invalid')), null);
  });
});
