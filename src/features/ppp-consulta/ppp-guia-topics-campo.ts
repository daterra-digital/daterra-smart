import type { GuiaTopicFicha } from './ppp-guia-topics';

export const PPP_GUIA_TOPIC_CULTURA_FENOLOGIA: GuiaTopicFicha = {
  id: 'CULTURA_FENOLOGIA',
  titulo: 'Cultura, Estádios BBCH & Proteção de Polinizadores',
  perguntas: [
    {
      pergunta: 'Como identificar as janelas fenológicas críticas na escala BBCH?',
      fundamento_tecnico: 'A escala BBCH padroniza os estádios de desenvolvimento das culturas de 00 (repouso/germinação) a 99 (senescência/pós-colheita).',
      impacto_na_decisao: 'Determina o momento exato de maior suscetibilidade ao inimigo cultural e evita aplicações fora da janela autorizada no rótulo.',
      aplicacao_pratica: 'Na vinha, o período BBCH 53–69 (botões florais à queda de pétalas) exige cobertura rigorosa contra míldio e proteção de floração.',
      procedimento_recomendado: 'Confirmar o código BBCH no Cockpit da Cultura antes de escolher o produto e ajustar o volume de calda à copa.',
    },
    {
      pergunta: 'Como articular ajuste LWA/TRV com o ensaio em branco do pulverizador?',
      fundamento_tecnico: 'O ensaio em branco verifica o débito real por bico com água limpa antes de aplicar fatores geométricos LWA (parede foliar) ou TRV (volume de copa).',
      impacto_na_decisao: 'Sem calibração prévia de pressão e velocidade, a dose ajustada por LWA/TRV não corresponde ao depósito real na folhagem.',
      aplicacao_pratica: 'Validar primeiro os L/min por bico na calculadora de Calibração e depois aplicar o fator de copa no Ajuste EPPO.',
      procedimento_recomendado: 'Efetuar ensaio em branco sempre que mudar de estádio fenológico ou bicos redutores de deriva.',
    },
    {
      pergunta: 'Qual é o fundamento científico dos índices de Densidade na Vinha (0,65–1,20) e nas Fruteiras (0,70–1,20)?',
      fundamento_tecnico: 'A norma EPPO PP 1/239 (3) harmoniza as unidades de expressão de dose (tLWA e tTRV) sem fixar multiplicadores visuais, enquanto os modelos europeus e internacionais calibram o adensamento foliar em torno da copa adulta padrão (1,00): na Vinha, o modelo DOSAVIÑA (Gil et al., 2019) define os multiplicadores 0,80 (baixa densidade), 1,00 (densidade padrão) e 1,20 (alta densidade), complementados na rebentação inicial pela porosidade óptica do DOSA3D (0,65; Román et al., 2022); nas Fruteiras, a escala parte da abertura inicial com elevada penetração de luz (0,70 em Sutton & Unrath, 1984/1988) e segue a calibração por porosidade foliar de pomar (0,80, 1,00, 1,20 em Salas et al., 2023).',
      impacto_na_decisao: 'Ajusta a massa de produto depositada à porosidade real da folhagem, evitando escorrimento em rebentações abertas e subcobertura no interior de copas densas.',
      aplicacao_pratica: 'Selecionar o esquema visual correspondente à abertura à luz observada na linha antes de introduzir altura e entrelinhas na calculadora EPPO 3D.',
      procedimento_recomendado: 'Consultar sempre os limites máximos de rótulo na caixa Dose Autorizada antes de validar doses com multiplicador 1,20.',
    },
  ],
};

export const PPP_GUIA_TOPIC_INIMIGO_PI: GuiaTopicFicha = {
  id: 'INIMIGO_PROTECAO_INTEGRADA',
  titulo: 'Inimigo Cultural & 8 Princípios da Proteção Integrada (Lei n.º 26/2013)',
  perguntas: [
    {
      pergunta: 'Como relacionar o ciclo de vida (ovo/larva/pupa/adulto) com o alvo do produto?',
      fundamento_tecnico: 'Cada substância ativa atua preferencialmente numa fase biológica (ovicida, larvicida, adulticida, preventivo de esporos ou curativo).',
      impacto_na_decisao: 'Aplicar um larvicida apenas sobre adultos ou pupas protegidas reduz drasticamente a eficácia e acelera a seleção de resistências.',
      aplicacao_pratica: 'Contra traça-da-uva (Lobesia botrana), monitorizar armadilhas para intervir no pico de eclosão ovicida/larvicida.',
      procedimento_recomendado: 'Cruzar o alvo biológico no Cockpit do Inimigo com os códigos IRAC/FRAC para planear a sequência.',
    },
    {
      pergunta: 'Quais são os 8 Princípios Obrigatórios da Proteção Integrada (Anexo II, Lei n.º 26/2013)?',
      fundamento_tecnico: 'Enquadramento legal obrigatório em Portugal: 1. Prevenção/supressão; 2. Monitorização e avisos; 3. Decisão por limiar económico (NEA); 4. Prioridade a meios não químicos; 5. Produtos seletivos; 6. Redução ao estritamente necessário; 7. Gestão antirresistência FRAC/IRAC/HRAC; 8. Verificação e registo.',
      impacto_na_decisao: 'A intervenção química é o último recurso após esgotar medidas preventivas e confirmar o Nível Económico de Ataque.',
      aplicacao_pratica: 'Registar observações de campo, justificação da intervenção e código de modo de ação no caderno de campo.',
      procedimento_recomendado: 'Consultar os 8 princípios no Cockpit do Inimigo e alternar sempre grupos FRAC/IRAC/HRAC entre gerações.',
    },
  ],
};
