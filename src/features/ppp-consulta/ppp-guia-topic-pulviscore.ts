import type { GuiaTopicFicha } from './ppp-guia-topics';

export const PPP_GUIA_TOPIC_PULVISCORE: GuiaTopicFicha = {
  id: 'PULVISCORE',
  titulo: 'PulviScore (0–100) · Aferição & Otimização Operacional',
  perguntas: [
    {
      pergunta: 'Como é calculado o PulviScore e o que significam os 5 pilares?',
      fundamento_tecnico: 'O PulviScore agrega 100 pontos determinísticos: Conformidade Regulamentar & Mistura (25 pts), Química da Calda & pH (20 pts), Controlo de Deriva & Meteorologia (25 pts), Segurança Ambiental & Zonas Sensíveis (15 pts) e Rigor de Medição no Campo (15 pts).',
      impacto_na_decisao: 'Permite identificar de imediato qual o fator limitante da pulverização — por exemplo, pH ácido numa calda cúprica ou vento elevado sem bico anti-deriva SDRT.',
      aplicacao_pratica: 'Subir de bico padrão (0%) para SDRT 75% num vento de 10 km/h aumenta o pilar de deriva e eleva a classificação global para BOA ou EXCELENTE.',
      procedimento_recomendado: 'Otimizar primeiro os pilares com menor pontuação antes de iniciar o enchimento do depósito.',
    },
    {
      pergunta: 'Porque muda a fiabilidade dos dados entre 60% (Estimativa) e 88% (Medido no Campo)?',
      fundamento_tecnico: 'Quando o índice usa valores de referência ou previsões gerais, a fiabilidade técnica estimada é de 60%; com medições efetivas no local (pHmetro/fitas, anemómetro e medição real da zona tampão), a fiabilidade sobe para 85%–90% (88% de referência).',
      impacto_na_decisao: 'Mesmo com estimativas (60%), o PulviScore é útil como ferramenta relativa de otimização, mas a correspondência exata com a eficácia no terreno exige validação instrumental no campo.',
      aplicacao_pratica: 'Ao medir pH 6,5 com medidor calibrado e vento de 7,0 km/h na parcela, ative "Medido no Campo" para desbloquear os +11 pontos do pilar de rigor e validar o tratamento.',
      procedimento_recomendado: 'Confirmar sempre o pH real da água de enchimento e o vento à altura da cultura antes de pulverizar.',
    },
  ],
};
