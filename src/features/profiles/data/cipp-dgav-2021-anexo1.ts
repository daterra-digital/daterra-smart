// src/features/profiles/data/cipp-dgav-2021-anexo1.ts
// Anexo 1 — Pulverizadores de Culturas Baixas (12 Rubricas) · Boletim Técnico DGAV (abril 2021) · DL n.º 78/2020 + ISO 16122-2

import {
  STATES_GRAVE_ONLY,
  STATES_PEQUENO_ONLY,
  STATES_PEQUENO_OR_GRAVE,
  type CippAnnexMatrix
} from './cipp-dgav-2021-types.ts';

export const CIPP_DGAV_2021_ANEXO_1: CippAnnexMatrix = {
  annexId: 'ANEXO_1',
  annexNumber: 1,
  title: 'Anexo 1 — Pulverizadores de Culturas Baixas',
  legalReference: 'Boletim Técnico DGAV (abril 2021) · DL n.º 78/2020 · EN ISO 16122-2:2015',
  rubrics: [
    {
      number: 1,
      id: 'a1_estado_geral',
      title: '1. Estado geral (Limpeza)',
      items: [
        { code: '1.1', label: 'Limpeza exterior e interior do equipamento (ausência de resíduos de calda)', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '1.2', label: 'Integridade estrutural do chassi, engates e apoios de estacionamento', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 2,
      id: 'a1_transmissao',
      title: '2. Transmissão de potência',
      items: [
        { code: '2.1', label: 'Proteção da árvore de transmissão (veio cardan) e correntes de retenção', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '2.2', label: 'Proteção de correias, polias e peças móveis expostas', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 3,
      id: 'a1_bomba',
      title: '3. Bomba',
      items: [
        { code: '3.1', label: 'Capacidade da bomba adequada ao débito dos bicos e agitação simultânea', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '3.2', label: 'Pulsações de pressão dentro da tolerância', tolerance: '<= 10%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '3.3', label: 'Pressão do tanque de compensação/oscilação (câmara de ar)', tolerance: '30–70% da pressão de trabalho', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' },
        { code: '3.4', label: 'Ausência de fugas de calda ou de óleo na bomba', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 4,
      id: 'a1_agitacao',
      title: '4. Agitação',
      items: [
        { code: '4.1', label: 'Agitação hidráulica ou mecânica operacional com visibilidade de recirculação', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 5,
      id: 'a1_deposito',
      title: '5. Depósito de calda',
      items: [
        { code: '5.1', label: 'Estanqueidade do depósito principal, tampa com respiro e válvula de descarga', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '5.2', label: 'Escala graduada de nível legível desde o posto de enchimento e do trator', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' },
        { code: '5.3', label: 'Depósito de água limpa para lavagem de mãos e sistema de limpeza do circuito', allowedStates: STATES_PEQUENO_ONLY, maxDefectSeverity: 'pequeno' }
      ]
    },
    {
      number: 6,
      id: 'a1_medicao_comando',
      title: '6. Sistemas de medição, comando e regulação',
      items: [
        { code: '6.1', label: 'Manómetro funcional, diâmetro mínimo e escala legível', tolerance: 'Diâmetro >= 63 mm; erro <= 0,2 bar ou 10%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '6.2', label: 'Recuperação da pressão de trabalho após fecho/abertura das secções', tolerance: '<= 10 s', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '6.3', label: 'Comando geral e comando individual de secções acessíveis e estanques', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 7,
      id: 'a1_tubagem',
      title: '7. Tubagem rígida e flexível',
      items: [
        { code: '7.1', label: 'Ausência de fugas, fissuras, dobragens ou abrasão em mangueiras e ligações', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 8,
      id: 'a1_filtragem',
      title: '8. Filtragem',
      items: [
        { code: '8.1', label: 'Presença e integridade de crivo de enchimento, filtro de aspiração e filtro de pressão', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' },
        { code: '8.2', label: 'Malha dos filtros compatível com os bicos montados e válvula de isolamento', allowedStates: STATES_PEQUENO_ONLY, maxDefectSeverity: 'pequeno' }
      ]
    },
    {
      number: 9,
      id: 'a1_barra',
      title: '9. Barra de pulverização',
      items: [
        { code: '9.1', label: 'Estabilidade, simetria e deformação vertical da barra', tolerance: '<= 10 cm ou <= 0,5% da largura', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '9.2', label: 'Deformação horizontal / alinhamento da barra', tolerance: '<= 2,5% da largura', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '9.3', label: 'Compensação de retornos calibrados ao fechar secções', tolerance: '<= 10%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '9.4', label: 'Quebra de pressão entre o manómetro e as extremidades da barra', tolerance: '<= 10%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 10,
      id: 'a1_bicos',
      title: '10. Bicos',
      items: [
        { code: '10.1', label: 'Homogeneidade de tipo, calibre, ângulo e orientação dos bicos na barra', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '10.2', label: 'Dispositivo antigota estanque após corte da pulverização', tolerance: 'Paragem <= 5 s', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 11,
      id: 'a1_distribuicao',
      title: '11. Distribuição transversal',
      items: [
        { code: '11.1', label: 'Coeficiente de variação (CV) na mesa de distribuição transversal', tolerance: 'CV <= 10%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '11.2', label: 'Desvio do débito face ao nominal (>= 1 L/min ou < 1 L/min) ou à média se desconhecido', tolerance: '<= 10% (>= 1 L/min); <= 15% (< 1 L/min); <= 5% média se desconhecido', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '11.3', label: 'Diferença de pressão entre setores da barra', tolerance: '<= 10%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 12,
      id: 'a1_ventilador',
      title: '12. Ventilador',
      items: [
        { code: '12.1', label: 'Estado da manga de ar / ventilador auxiliar (se aplicável), grelha de proteção e embraiagem', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    }
  ]
};
