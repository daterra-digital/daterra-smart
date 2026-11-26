// src/features/profiles/data/cipp-dgav-2021-anexo3.ts
// Anexo 3 — Equipamento de Pulverização Manual / Pistolas e Lanças (11 Rubricas) · Boletim Técnico DGAV (abril 2021) · DL n.º 78/2020

import {
  STATES_GRAVE_ONLY,
  STATES_PEQUENO_ONLY,
  STATES_PEQUENO_OR_GRAVE,
  type CippAnnexMatrix
} from './cipp-dgav-2021-types.ts';

export const CIPP_DGAV_2021_ANEXO_3: CippAnnexMatrix = {
  annexId: 'ANEXO_3',
  annexNumber: 3,
  title: 'Anexo 3 — Equipamento de Pulverização Manual (Pistolas e Lanças)',
  legalReference: 'Boletim Técnico DGAV (abril 2021) · DL n.º 78/2020 · EN ISO 16122:2015',
  rubrics: [
    {
      number: 1,
      id: 'a3_estado_geral',
      title: '1. Estado geral (Limpeza)',
      items: [
        { code: '1.1', label: 'Limpeza exterior e interior do grupo motobomba, depósito e lanças', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 2,
      id: 'a3_transmissao',
      title: '2. Transmissão de potência',
      items: [
        { code: '2.1', label: 'Proteções da transmissão (veio cardan, correias ou motor auxiliar) quando aplicável', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 3,
      id: 'a3_bomba',
      title: '3. Bomba',
      items: [
        { code: '3.1', label: 'Capacidade da bomba, estabilidade de pressão e ausência de fugas', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '3.2', label: 'Tanque de compensação/pulsações operacional (quando existente)', tolerance: 'Pulsações <= 10%', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 4,
      id: 'a3_agitacao',
      title: '4. Agitação',
      items: [
        { code: '4.1', label: 'Agitação da calda no depósito (quando o equipamento dispõe de depósito acoplado)', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 5,
      id: 'a3_deposito',
      title: '5. Depósito de calda',
      items: [
        { code: '5.1', label: 'Estanqueidade do depósito, tampa vedada e indicador de nível legível (quando aplicável)', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 6,
      id: 'a3_medicao_comando',
      title: '6. Sistemas de medição, comando e regulação',
      items: [
        { code: '6.1', label: 'Manómetro funcional e legível na unidade de pressão', tolerance: 'Diâmetro >= 63 mm; erro <= 10%', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '6.2', label: 'Válvula reguladora de pressão operacional e estanque', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 7,
      id: 'a3_tubagem',
      title: '7. Tubagem rígida e flexível',
      items: [
        { code: '7.1', label: 'Mangueiras de alta pressão e enrolador sem fissuras, dobras ou fugas', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 8,
      id: 'a3_filtragem',
      title: '8. Filtragem',
      items: [
        { code: '8.1', label: 'Presença e estado dos filtros de aspiração, pressão e punho da pistola', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 9,
      id: 'a3_gatilho',
      title: '9. Gatilho da pistola',
      items: [
        { code: '9.1', label: 'Presença e funcionamento mecânico suave do gatilho / válvula de corte', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '9.2', label: 'Abertura e fecho rápidos sem encravamento', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' },
        { code: '9.3', label: 'Ausência total de gotejamento na posição "off" (fechado)', allowedStates: STATES_GRAVE_ONLY, maxDefectSeverity: 'grave' }
      ]
    },
    {
      number: 10,
      id: 'a3_regulacao_debito',
      title: '10. Regulação do débito e do ângulo',
      items: [
        { code: '10.1', label: 'Mecanismo de regulação do débito e do ângulo de pulverização funcional e estável', allowedStates: STATES_PEQUENO_OR_GRAVE, maxDefectSeverity: 'grave' },
        { code: '10.2', label: 'Uniformidade do leque/cone sem estrias ou obstruções', allowedStates: STATES_PEQUENO_ONLY, maxDefectSeverity: 'pequeno' }
      ]
    },
    {
      number: 11,
      id: 'a3_medicao_debito',
      title: '11. Medição de débito',
      items: [
        {
          code: '11.1',
          label: 'Registo da medição de débito efetivo, pressão de ensaio, tipo de bico e comprimento da tubagem',
          tolerance: 'L/min · bar (kg/cm²) · tipo de bico · comprimento da tubagem (m)',
          allowedStates: STATES_PEQUENO_OR_GRAVE,
          maxDefectSeverity: 'grave'
        }
      ]
    }
  ]
};
