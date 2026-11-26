import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getEstadoVisualSemantica, resolverEstadoBannerEBadge } from '../../features/ppp-consulta/ppp-estado-visual.helper.ts';

describe('Semântica Visual DGAV & Coerência Banner/Badge PPP', () => {
  it('devolve rótulos canónicos e tooltips explicativos para os 4 estados DGAV', () => {
    const prodVigor = getEstadoVisualSemantica('EM_VIGOR', 'PRODUTO');
    assert.equal(prodVigor.label, 'Autorização Válida');
    assert.ok(prodVigor.tooltip.includes('Comercialização e utilização autorizadas'));
    assert.equal(prodVigor.bannerTheme.bloqueiaAcao, false);

    const finVigor = getEstadoVisualSemantica('EM_VIGOR', 'FINALIDADE');
    assert.equal(finVigor.label, 'Finalidade Autorizada');

    const venda = getEstadoVisualSemantica('CANCELADA_VENDA_PERMITIDA', 'PRODUTO');
    assert.equal(venda.label, 'Venda Permitida');
    assert.ok(venda.tooltip.includes('Venda e Uso Permitidos'));

    const uso = getEstadoVisualSemantica('CANCELADA_USO_PERMITIDO', 'FINALIDADE');
    assert.equal(uso.label, 'Uso Permitido');
    assert.ok(uso.tooltip.includes('Venda Interdita e Uso Permitido'));
    assert.equal(uso.bannerTheme.bloqueiaAcao, false);

    const interdita = getEstadoVisualSemantica('CANCELADA_INTERDITA', 'FINALIDADE');
    assert.equal(interdita.label, 'Uso Interdito');
    assert.ok(interdita.tooltip.includes('Venda e Uso Interditos'));
    assert.equal(interdita.bannerTheme.bloqueiaAcao, true);
  });

  it('mantém coerência estrita entre banner e badge (cenário 1,4SIGHT AV 1567: produto em vigor vs. finalidade cancelada)', () => {
    const vistaProdutoGeral = resolverEstadoBannerEBadge({
      produtoEstado: 'EM_VIGOR',
      prescricaoEstado: 'EM_VIGOR',
      hasCombinacaoEspecifica: false,
      filtroSifito: 'EM_VIGOR',
    });
    assert.equal(vistaProdutoGeral.estadoEfetivo, 'EM_VIGOR');
    assert.equal(vistaProdutoGeral.contexto, 'PRODUTO');
    assert.equal(vistaProdutoGeral.visual.label, 'Autorização Válida');

    const vistaFinalidadeCancelada = resolverEstadoBannerEBadge({
      produtoEstado: 'EM_VIGOR',
      prescricaoEstado: 'CANCELADA_USO_PERMITIDO',
      hasCombinacaoEspecifica: true,
      filtroSifito: 'EM_VIGOR',
    });
    assert.equal(vistaFinalidadeCancelada.estadoEfetivo, 'CANCELADA_USO_PERMITIDO');
    assert.equal(vistaFinalidadeCancelada.contexto, 'FINALIDADE');
    assert.equal(vistaFinalidadeCancelada.visual.label, 'Uso Permitido');
    assert.ok(vistaFinalidadeCancelada.visual.bannerTheme.cardClass.includes('bg-orange-600'));

    const vistaListaCanceladas = resolverEstadoBannerEBadge({
      produtoEstado: 'EM_VIGOR',
      prescricaoEstado: 'CANCELADA_INTERDITA',
      hasCombinacaoEspecifica: false,
      filtroSifito: 'CANCELADAS_TODAS',
    });
    assert.equal(vistaListaCanceladas.estadoEfetivo, 'CANCELADA_INTERDITA');
    assert.equal(vistaListaCanceladas.visual.label, 'Uso Interdito');
    assert.equal(vistaListaCanceladas.visual.bannerTheme.bloqueiaAcao, true);
  });
});
