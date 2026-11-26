import type { GuiaTopicFicha, GuiaTopicId } from './ppp-guia-topics';

export type EnvGuiaTopicId = Extract<
  GuiaTopicId,
  | 'PKA_LOGKOW_CHUVA'
  | 'ABELHAS_SPE8'
  | 'GUS_DT50_KOC'
  | 'ZONA_TAMPAO_SPE3'
  | 'TOXICOLOGIA_HUMANA'
  | 'DRONE_UAV'
>;

export const PPP_GUIA_TOPICS_ENV: Readonly<Record<EnvGuiaTopicId, GuiaTopicFicha>> = {
  PKA_LOGKOW_CHUVA: {
    id: 'PKA_LOGKOW_CHUVA',
    titulo: 'Propriedades Físico-Químicas (pKa, log Kow & Resistência à lavagem pela chuva)',
    perguntas: [
      {
        pergunta: 'O que é a ionização (pKa) e a solubilidade em água (mg/L)?',
        fundamento_tecnico: 'A ionização (pKa) ocorre quando, consoante o pH da água, parte das moléculas ganha carga elétrica (ionizada) e parte fica neutra; a solubilidade (mg/L) é a quantidade máxima dissolvida num litro de água sem formar depósito no fundo do tanque.',
        impacto_na_decisao: 'Moléculas neutras atravessam mais facilmente a cera das folhas, enquanto as ionizadas ficam retidas na água da calda; substâncias pouco solúveis decantam rapidamente se não houver agitação permanente.',
        aplicacao_pratica: 'Enxofre (solubilidade 0,06 mg/L) e pós molháveis exigem agitador hidráulico ligado do início ao fim da aplicação.',
        procedimento_recomendado: 'Ajustar o pH da água para a faixa ótima do produto e manter a agitação ativa até esvaziar o depósito.',
      },
      {
        pergunta: 'O que distingue uma molécula hidrófila de uma lipófila (log Kow)?',
        fundamento_tecnico: 'Molécula hidrófila (log Kow < 1) tem afinidade com a água, dissolvendo-se bem mas penetrando lentamente na película cerosa; molécula lipófila (log Kow > 3) tem afinidade com gorduras e ceras, atravessando rapidamente a cutícula foliar.',
        impacto_na_decisao: 'Produtos muito hidrófilos atuam sobretudo à superfície ou por via sistémica se absorvidos; produtos lipófilos fixam-se rapidamente na cera da folha e resistem melhor à lavagem.',
        aplicacao_pratica: 'Oxicloreto de cobre (log Kow -0,50) permanece na superfície protetora da folha, exigindo cobertura uniforme.',
        procedimento_recomendado: 'Escolher bicos adequados à cobertura pretendida (contacto superficial vs. penetração cuticular).',
      },
      {
        pergunta: 'O que significa a Resistência à lavagem pela chuva?',
        fundamento_tecnico: 'É o tempo mínimo necessário sem precipitação após a aplicação para o produto secar, fixar-se ou ser absorvido pela folha sem ser arrastado pela água.',
        impacto_na_decisao: 'Chuva intensa antes de completar este período lava o depósito foliar e obriga a reavaliar a proteção da cultura.',
        aplicacao_pratica: 'Oxicloreto de cobre apresenta fixação média de 4,0 horas; Bacillus thuringiensis requer cerca de 6,0 horas.',
        procedimento_recomendado: 'Consultar a janela horária meteorológica na DATERRA Smart antes de iniciar o tratamento.',
      },
      {
        pergunta: 'Quando é necessário usar adjuvantes ou evitar óleos?',
        fundamento_tecnico: 'Adjuvantes reduzem a tensão superficial ou aumentam a retenção foliar, mas solventes oleosos rompem cutículas sensíveis.',
        impacto_na_decisao: 'Produtos de contacto combinados com óleos penetrantes podem causar queimadura foliar em tecidos jovens.',
        aplicacao_pratica: 'Evitar óleos em caldas com enxofre ou cobre em temperaturas acima de 28,0 °C.',
        procedimento_recomendado: 'Aplicar adjuvantes apenas quando expressamente recomendado no rótulo autorizado.',
      },
    ],
  },
  ABELHAS_SPE8: {
    id: 'ABELHAS_SPE8',
    titulo: 'Polinizadores (ApisTox LD50 / SPe8) & Fauna Auxiliar',
    perguntas: [
      {
        pergunta: 'Como ler o valor LD50 para abelhas (Apis mellifera)?',
        fundamento_tecnico: 'Dose letal mediana aguda (µg/abelha) por contacto ou via oral proveniente da base EFSA OpenFoodTox.',
        impacto_na_decisao: 'Valores LD50 < 2,0 µg/abelha indicam alta toxicidade e exigem bloqueio estrito durante a floração.',
        aplicacao_pratica: 'Oxicloreto de cobre apresenta LD50 de 12,1 µg/abelha (risco reduzido), enquanto inseticidas piretroides são altamente tóxicos.',
        procedimento_recomendado: 'Nunca pulverizar durante a floração da cultura nem sobre infestantes floridas na entrelinha.',
      },
      {
        pergunta: 'O que exige a frase regulamentar SPe8 e como proteger auxiliares?',
        fundamento_tecnico: 'SPe8 impõe restrições legais de horário, corte prévio de floração adventícia e proteção de colmeias vizinhas.',
        impacto_na_decisao: 'Preserva ácaros fitoseídeos, crisopídeos e abelhas essenciais à polinização e ao controlo biológico natural.',
        aplicacao_pratica: 'Em produção integrada, optar por substâncias seletivas (ex.: Bacillus thuringiensis) sempre que possível.',
        procedimento_recomendado: 'Cortar ou triturar a cobertura vegetal florida antes do tratamento e aplicar ao entardecer.',
      },
      {
        pergunta: 'Posso avisar apicultores locais antes da aplicação?',
        fundamento_tecnico: 'A comunicação prévia permite fechar ou resguardar colmeias temporariamente em tratamentos autorizados fora de floração.',
        impacto_na_decisao: 'Reduz conflitos ambientais e assegura boas práticas de vizinhança agrícola.',
        aplicacao_pratica: 'Registar a hora exata de início e fim do tratamento no caderno de campo digital.',
        procedimento_recomendado: 'Confirmar a ausência de apiários na faixa de deriva a jusante do vento dominante.',
      },
    ],
  },
  GUS_DT50_KOC: {
    id: 'GUS_DT50_KOC',
    titulo: 'Lixiviação no Solo (Índice GUS, DT50 & Koc)',
    perguntas: [
      {
        pergunta: 'O que mede o Índice GUS e quais os seus limiares?',
        fundamento_tecnico: 'Groundwater Ubiquity Score: GUS = log10(DT50) × (4 − log10(Koc)), combinando persistência com adsorção no solo.',
        impacto_na_decisao: 'GUS > 2,8 indica elevado risco de lixiviação para aquíferos; GUS < 1,8 indica baixo risco.',
        aplicacao_pratica: 'Substâncias com GUS negativo (ex.: cobre -0,45) ficam fortemente retidas nos coloides superficiais.',
        procedimento_recomendado: 'Em solos arenosos e permeáveis com GUS > 2,8, evitar aplicações antes de chuvas intensas.',
      },
      {
        pergunta: 'Qual o significado de DT50 e Koc em campo?',
        fundamento_tecnico: 'DT50 é o tempo em dias para degradar 50% da substância no solo; Koc mede a ligação à matéria orgânica.',
        impacto_na_decisao: 'DT50 longo com Koc baixo favorece a descida em profundidade com a água de drenagem ou rega.',
        aplicacao_pratica: 'Oxicloreto de cobre tem Koc elevado (2.500), pelo que o risco principal é escorrimento superficial e não lixiviação.',
        procedimento_recomendado: 'Manter cobertura vegetal na entrelinha para travar a erosão hídrica e reter partículas.',
      },
      {
        pergunta: 'Que cuidados ter perto de furos de captação e aquíferos?',
        fundamento_tecnico: 'Zonas vulneráveis a nitratos ou captações de água potável têm perímetros de proteção legais específicos.',
        impacto_na_decisao: 'Evita contaminação pontual durante o enchimento e lavagem do pulverizador.',
        aplicacao_pratica: 'Nunca encher nem lavar o depósito diretamente junto a poços, furos ou valas.',
        procedimento_recomendado: 'Efetuar o triplo enxaguamento e a diluição final das águas de lavagem dentro da parcela tratada.',
      },
    ],
  },
  ZONA_TAMPAO_SPE3: {
    id: 'ZONA_TAMPAO_SPE3',
    titulo: 'Ecotoxicologia Aquática (LC50/EC50) & Zona Tampão SPe3',
    perguntas: [
      {
        pergunta: 'Como funciona a distância de segurança SPe3 junto a linhas de água?',
        fundamento_tecnico: 'Faixa não tratada obrigatória entre a zona pulverizada e massas de água superficiais para proteger peixes e invertebrados.',
        impacto_na_decisao: 'Substâncias com LC50/EC50 baixo (ex.: cobre 0,42 mg/L) exigem zonas tampão base alargadas (15 a 20 m).',
        aplicacao_pratica: 'Uma zona SPe3 base de 20 m representa a largura mínima sem bicos redutores de deriva.',
        procedimento_recomendado: 'Medir a distância real ao ribeiro ou charco antes de iniciar a primeira passagem.',
      },
      {
        pergunta: 'Como os bicos SDRT reduzem a zona tampão SPe3?',
        fundamento_tecnico: 'Bicos de indução de ar certificados (SDRT 50%, 75%, 90%) produzem gotas maiores que resistem ao arrastamento pelo vento.',
        impacto_na_decisao: 'Permitem reduzir proporcionalmente a faixa não tratada quando o rótulo autorizado prevê redução por deriva.',
        aplicacao_pratica: 'Com bico SDRT 50%, uma zona base de 20 m pode ser ajustada para 10 m, mantendo margem mínima segura.',
        procedimento_recomendado: 'Usar a ferramenta Personalizar para a Minha Parcela para calcular a SPe3 ajustada ao seu bico.',
      },
      {
        pergunta: 'Qual a relação entre vento e deriva para cursos de água?',
        fundamento_tecnico: 'O vento sopra partículas finas para além da bordadura da parcela, multiplicando a deposição na água.',
        impacto_na_decisao: 'Desligar os bicos do lado da linha de água ou virar o fluxo de ar apenas para o interior da parcela.',
        aplicacao_pratica: 'Em atomizadores 3D, fechar o setor esquerdo/direito na última linha junto ao ribeiro.',
        procedimento_recomendado: 'Suspender a aplicação se o vento soprar em direção à massa de água acima dos limites seguros.',
      },
    ],
  },
  TOXICOLOGIA_HUMANA: {
    id: 'TOXICOLOGIA_HUMANA',
    titulo: 'Toxicologia Humana (ADI, ARfD & AOEL)',
    perguntas: [
      {
        pergunta: 'Qual a diferença entre ADI, ARfD e AOEL?',
        fundamento_tecnico: 'ADI é a ingestão diária aceitável ao longo da vida; ARfD é o limite agudo numa refeição; AOEL é o limite de exposição do operador.',
        impacto_na_decisao: 'Valores baixos de AOEL (ex.: 0,08 mg/kg pc) exigem proteção dérmica e respiratória reforçada durante a preparação.',
        aplicacao_pratica: 'O consumidor está protegido pelo cumprimento do IS/LMR; o aplicador está protegido pelo cumprimento do AOEL via EPI.',
        procedimento_recomendado: 'Utilizar sempre luvas nitrilo EN 374 na manipulação do produto concentrado e lavagem de filtros.',
      },
      {
        pergunta: 'Como interpretar os pictogramas CLP e frases H/EUH?',
        fundamento_tecnico: 'Símbolos padronizados (GHS07, GHS09) e advertências de perigo reguladas pelo Regulamento CLP europeu.',
        impacto_na_decisao: 'Identificam rapidamente perigos ambientais aquáticos (H410) ou irritação/toxicidade para o utilizador.',
        aplicacao_pratica: 'GHS09 (peixe e árvore) obriga a cuidados redobrados com deriva e eliminação de sobras de calda.',
        procedimento_recomendado: 'Ler as frases de precaução no rótulo antes de transportar ou armazenar o produto.',
      },
      {
        pergunta: 'Quando é segura a reentrada na parcela após aplicação?',
        fundamento_tecnico: 'Apenas após secagem completa da calda e termo do Intervalo de Reentrada (IR) em horas.',
        impacto_na_decisao: 'Previne exposição dérmica de trabalhadores em operações de poda, empa ou monda manual.',
        aplicacao_pratica: 'Se o IR for de 24 horas, evitar entrada sem EPI nas primeiras 24 horas após o tratamento.',
        procedimento_recomendado: 'Sinalizar a parcela tratada e registar a hora de conclusão do tratamento.',
      },
    ],
  },
  DRONE_UAV: {
    id: 'DRONE_UAV',
    titulo: 'Pulverização por Drone UAV & Enquadramento Legal',
    perguntas: [
      {
        pergunta: 'O que diz a lei atual na UE e em Portugal sobre Drones UAV?',
        fundamento_tecnico: 'A Diretiva 2009/128/CE proíbe a pulverização aérea geral, transposta em Portugal pelo DL n.º 91/2016.',
        impacto_na_decisao: 'Só é legal aplicar por UAV com derrogação expressa da autoridade nacional (DGAV) e menção explícita no rótulo.',
        aplicacao_pratica: 'Um produto sem autorização UAV (ex.: formulações WP para alto volume) não pode ser aplicado por drone.',
        procedimento_recomendado: 'Verificar o estado de homologação UAV no separador 5 antes de planear qualquer voo.',
      },
      {
        pergunta: 'O que muda com a revisão legislativa Pacote Omnibus X?',
        fundamento_tecnico: 'A proposta COM(2025) 1021 e a Posição do Conselho da UE de 27/05/2026 criam regras harmonizadas para pulverização UAV de precisão.',
        impacto_na_decisao: 'Facilitará a aprovação específica de produtos de baixo risco para drones com menor deriva face à aplicação aérea tripulada.',
        aplicacao_pratica: 'A DATERRA Smart já monitoriza vento, rajadas, ΔT e IRD para preparar a conformidade documental do piloto remoto.',
        procedimento_recomendado: 'Aguardar a adoção nacional definitiva antes de aplicar produtos ainda sem rótulo UAV autorizado.',
      },
      {
        pergunta: 'Quais os limites operacionais de vento e volume para Drone UAV?',
        fundamento_tecnico: 'Limite máximo de vento de 15,0 km/h (4,17 m/s) e volume mínimo de referência de 15,0 L/ha para evitar evaporação e deriva.',
        impacto_na_decisao: 'Vento > 15,0 km/h ou gotas demasiado finas (< 200 µm) com ΔT elevado provocam deriva aérea severa.',
        aplicacao_pratica: 'Usar a ferramenta Personalizar para a Minha Parcela (Drone UAV) para calcular buffer zone, swath e velocidade em m/s.',
        procedimento_recomendado: 'Voar em faixas paralelas perpendiculares ao vento a 2,5 m acima da copa e exportar o plano em PDF.',
      },
    ],
  },
};
