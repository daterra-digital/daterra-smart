// src/features/profiles/data/cipp-dgav-2021-anexo2.ts
// Anexo 2 — Pulverizadores de Culturas Arbustivas e Arbóreas (12 Rubricas) · Boletim Técnico DGAV (abril 2021) · DL n.º 78/2020 + ISO 16122-3

import {
  STATES_GRAVE_ONLY,
  STATES_PEQUENO_ONLY,
  STATES_PEQUENO_OR_GRAVE,
  type CippAnnexMatrix
} from './cipp-dgav-2021-types.ts';

export const CIPP_DGAV_2021_ANEXO_2: CippAnnexMatrix = {
  annexId: 'ANEXO_2',
  annexNumber: 2,
  title: 'Anexo 2 — Pulverizadores de Culturas Arbustivas e Arbóreas',
  legalReference: 'Boletim Técnico DGAV (abril 2021) · DL n.º 78/2020 · EN ISO 16122-3:2015',
  rubrics: [
    {
      number: 1,
      id: 'a2_estado_geral',
      title: '1. Estado geral (Limpeza)',
      items: [
        { code: '1.1', label: 'Limpeza exterior e interior do atomizador / pulverizador (sem resíduos de calda)', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '1.2', label: 'Estado estrutural do chassi, engate, eixo e proteções gerais', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 2,
      id: 'a2_transmissao',
      title: '2. Transmissão de potência',
      items: [
        { code: '2.1', label: 'Proteção da árvore de transmissão (veio cardan) e correntes de fixação', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '2.2', label: 'Proteção dos órgãos rotativos e transmissão ao ventilador', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 3,
      id: 'a2_bomba',
      title: '3. Bomba',
      items: [
        { code: '3.1', label: 'Capacidade da bomba adequada ao débito total e agitação simultânea', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '3.2', label: 'Pulsações de pressão dentro dos limites', tolerance: '<= 10%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '3.3', label: 'Pressão do tanque de compensação/oscilação', tolerance: '30–70% da pressão de trabalho', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' },
        { code: '3.4', label: 'Ausência de fugas na bomba de alta pressão', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 4,
      id: 'a2_agitacao',
      title: '4. Agitação',
      items: [
        { code: '4.1', label: 'Agitação funcional e visível garantindo homogeneidade da calda', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 5,
      id: 'a2_deposito',
      title: '5. Depósito de calda',
      items: [
        { code: '5.1', label: 'Estanqueidade do depósito, tampa vedada e válvula de drenagem segura', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '5.2', label: 'Indicador de nível legível e depósito de água limpa operacional', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 6,
      id: 'a2_medicao_comando',
      title: '6. Sistemas de medição, comando e regulação',
      items: [
        { code: '6.1', label: 'Manómetro visível do posto de condução com diâmetro e precisão adequados', tolerance: 'Diâmetro >= 63 mm; erro <= 10%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '6.2', label: 'Recuperação de pressão após fecho/reabertura de setores', tolerance: '<= 10 s', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 7,
      id: 'a2_tubagem',
      title: '7. Tubagem rígida e flexível',
      items: [
        { code: '7.1', label: 'Ausência de fugas, fissuras ou contacto com peças móveis/quentes', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 8,
      id: 'a2_filtragem',
      title: '8. Filtragem',
      items: [
        { code: '8.1', label: 'Crivo de enchimento, filtro de aspiração e filtro de pressão limpos e íntegros', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' },
        { code: '8.2', label: 'Malha de filtragem adequada ao calibre dos bicos', allowedStates: STATES_PEQUENO_ONLY, maxDefectSeverity: 'pequeno' }
      ]
    },
    {
      number: 9,
      id: 'a2_bicos_barra',
      title: '9. Bicos / Barra',
      items: [
        { code: '9.1', label: 'Simetria de montagem e orientação dos bicos entre os lados esquerdo e direito', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '9.2', label: 'Dispositivo antigota estanque após fecho', tolerance: 'Paragem <= 5 s', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '9.3', label: 'Possibilidade de encerramento individual dos porta-bicos', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 10,
      id: 'a2_quebra_pressao',
      title: '10. Quebra de pressão',
      items: [
        { code: '10.1', label: 'Generalidades de queda de pressão entre manómetro e rampas/arcos', tolerance: '<= 15%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '10.2', label: 'Compensação de retornos calibrados após corte de setor', tolerance: '<= 10% após 10 s', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 11,
      id: 'a2_distribuicao',
      title: '11. Distribuição',
      items: [
        { code: '11.1', label: 'Uniformidade visual do jato e simetria de distribuição esquerda/direita', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '11.2', label: 'Desvio do débito dos bicos face ao nominal ou à média do conjunto', tolerance: '<= 15% nominal ou <= 5% média', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '11.3', label: 'Diferença de pressão na entrada dos setores e entre entrada e saída', tolerance: 'Entrada <= 10% e entrada/saída <= 10%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 12,
      id: 'a2_ventilador',
      title: '12. Ventilador',
      items: [
        { code: '12.1', label: 'Embraiagem/desembraiagem funcional do ventilador e grelhas de proteção intactas', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '12.2', label: 'Estado das pás, defletores de ar e ausência de vibrações anómalas', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    }
  ]
};
