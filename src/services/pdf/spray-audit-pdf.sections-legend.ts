// src/services/pdf/spray-audit-pdf.sections-legend.ts
// Secção 8 — Legenda de Indicadores Técnicos & Enquadramento dos Pontos Geradores de Alerta (PT-PT)

import type { PdfLayoutEngine } from './spray-audit-pdf.layout.ts';

const INDICATORS_LEGEND: ReadonlyArray<readonly [string, string]> = [
  ['LWA (m²/ha)', 'Área de Parede Foliar: superfície vegetal bilateral tratável por hectare em culturas 3D.'],
  ['TRV (m³/ha)', 'Volume de Copa: volume tridimensional de vegetação por hectare para ajuste de calda e ar.'],
  ['EPPO (L/ha)', 'Volume de calda de referência agronómica derivado da geometria e densidade da copa.'],
  ['IPP', 'Inspeção Periódica de Pulverizadores obrigatória segundo o Decreto-Lei n.º 86/2010.'],
  ['Desvio Bico (%)', 'Diferença percentual entre o débito real medido e o débito tabelado à pressão de trabalho.'],
  ['Delta T (°C)', 'Diferença entre temperatura de bolbo seco e bolbo húmido; mede a taxa de evaporação das gotas.'],
  ['IRD (0-200%)', 'Índice de Risco de Deriva (Ref. 100% = condição padrão). Valores menores indicam menor risco.'],
  ['Selo SHA-256', 'Impressão digital criptográfica que assegura a integridade técnica da ficha de calibração.']
];

const ALERTS_FRAMING: ReadonlyArray<readonly [string, string]> = [
  ['IPP Caducada', 'Equipamento fora do ciclo legal de inspeção obrigatória (DL n.º 86/2010).'],
  ['Desvio Débito > 10%', 'Desgaste ou obstrução do bico acima da tolerância técnica recomendada.'],
  ['Sobre-ventilação 3D', 'Caudal de ar > 120% do ótimo face à copa, aumentando o risco de deriva e atravessamento.'],
  ['Delta T < 2,0 °C', 'Baixa evaporação ou inversão térmica: risco de gotas suspensas e deriva a longa distância.'],
  ['Rajada / Vento UAV', 'Turbulência acentuada ou vento > 4,17 m/s (15 km/h), limite legal aéreo (DL n.º 91/2016).'],
  ['Declive > 5% (noturno)', 'Risco de escoamento de ar frio catabático com arrastamento de névoa fora da parcela.'],
  ['Precipitação > 0,2 mm/h', 'Bloqueio operacional por lavagem (Wash-off) da calda antes da secagem na superfície foliar.']
];

export function renderLegendSection(layout: PdfLayoutEngine): void {
  layout.drawSectionTitle('8. LEGENDA & ENQUADRAMENTO DE ALERTAS');

  layout.drawSubTitle('8.1 Legenda de Indicadores Técnicos');
  for (const [term, desc] of INDICATORS_LEGEND) {
    layout.drawFullRow(term, desc);
  }
  layout.y -= 4;

  layout.drawSubTitle('8.2 Enquadramento dos Pontos Geradores de Alerta');
  for (const [alertName, reason] of ALERTS_FRAMING) {
    layout.drawFullRow(alertName, reason);
  }
}
