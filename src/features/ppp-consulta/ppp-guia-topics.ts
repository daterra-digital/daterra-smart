import { PPP_GUIA_TOPIC_PULVISCORE } from './ppp-guia-topic-pulviscore';
import { PPP_GUIA_TOPIC_SIFITO_ESTADOS } from './ppp-guia-topic-sifito-estados';
import { PPP_GUIA_TOPIC_CULTURA_FENOLOGIA, PPP_GUIA_TOPIC_INIMIGO_PI } from './ppp-guia-topics-campo';
import { PPP_GUIA_TOPICS_ENV } from './ppp-guia-topics-env';

export type GuiaTopicId =
  | 'AUTORIZACAO_DATAS' | 'CLASSIFICACAO_5_EIXOS' | 'DOSES_EPPO_3D' | 'EPI_SEGURANCA'
  | 'PH_EXCECAO_CUPRICA' | 'WALES_MISTURA' | 'PKA_LOGKOW_CHUVA' | 'ABELHAS_SPE8'
  | 'GUS_DT50_KOC' | 'ZONA_TAMPAO_SPE3' | 'TOXICOLOGIA_HUMANA' | 'DRONE_UAV'
  | 'PULVISCORE' | 'SIFITO_ESTADOS' | 'CULTURA_FENOLOGIA' | 'INIMIGO_PROTECAO_INTEGRADA';

export type GuiaCategoriaTabId = 'PRODUTO_CALDA' | 'CULTURA_FENOLOGIA' | 'INIMIGO_PROTECAO_INTEGRADA';

export interface GuiaPerguntaAcordeao {
  readonly pergunta: string; readonly fundamento_tecnico: string; readonly impacto_na_decisao: string;
  readonly aplicacao_pratica: string; readonly procedimento_recomendado: string;
}
export interface GuiaTopicFicha { readonly id: GuiaTopicId; readonly titulo: string; readonly perguntas: readonly GuiaPerguntaAcordeao[] }

export const GUIA_TEMAS_CATEGORIAS: ReadonlyArray<{ readonly id: GuiaCategoriaTabId; readonly label: string; readonly topicIds: readonly GuiaTopicId[] }> = [
  { id: 'PRODUTO_CALDA', label: '1. Produto & Química de Calda', topicIds: ['AUTORIZACAO_DATAS', 'CLASSIFICACAO_5_EIXOS', 'WALES_MISTURA', 'PH_EXCECAO_CUPRICA', 'PKA_LOGKOW_CHUVA', 'EPI_SEGURANCA', 'GUS_DT50_KOC', 'ZONA_TAMPAO_SPE3', 'TOXICOLOGIA_HUMANA', 'DRONE_UAV', 'PULVISCORE', 'SIFITO_ESTADOS'] },
  { id: 'CULTURA_FENOLOGIA', label: '2. Cultura & Fenologia BBCH', topicIds: ['CULTURA_FENOLOGIA', 'DOSES_EPPO_3D', 'ABELHAS_SPE8'] },
  { id: 'INIMIGO_PROTECAO_INTEGRADA', label: '3. Inimigo Cultural & Proteção Integrada', topicIds: ['INIMIGO_PROTECAO_INTEGRADA'] },
];

export function resolverCategoriaGuiaParaTopico(topicId: GuiaTopicId | null, fallback: GuiaCategoriaTabId = 'PRODUTO_CALDA'): GuiaCategoriaTabId {
  if (!topicId) return fallback;
  return GUIA_TEMAS_CATEGORIAS.find((c) => c.topicIds.includes(topicId))?.id ?? fallback;
}

export const PPP_GUIA_TOPICS: Readonly<Record<GuiaTopicId, GuiaTopicFicha>> = {
  AUTORIZACAO_DATAS: {
    id: 'AUTORIZACAO_DATAS', titulo: 'Autorização (AV/APV/ACP) & Datas DGAV',
    perguntas: [
      { pergunta: 'O que distinguem as autorizações AV, APV, ACP e Art. 53.º?', fundamento_tecnico: 'AV (Autorização de Venda), APV (Autorização Provisória de Venda), ACP (Autorização de Comércio Paralelo) e Art. 53.º (Emergência Fitossanitária de 120 dias).', impacto_na_decisao: 'Confirma que o produto comercializado tem enquadramento legal ativo no Estado-Membro.', aplicacao_pratica: 'Um produto ACP tem a mesma composição do produto de referência, mas com registo próprio no rótulo.', procedimento_recomendado: 'Verificar sempre o número exato impresso na embalagem antes da aplicação.' },
      { pergunta: 'Como funcionam as 4 datas e o período de graça?', fundamento_tecnico: 'Cronologia regulada pela DGAV: Submissão, Validade, Limite de Comercialização e Limite de Aplicação.', impacto_na_decisao: 'Após o Limite de Comercialização não pode comprar; após o Limite de Aplicação não pode aplicar stock existente.', aplicacao_pratica: 'O período de graça concede tipicamente 6 meses para venda e mais 6 a 12 meses para escoamento.', procedimento_recomendado: 'Dar prioridade de uso aos lotes com Limite de Aplicação mais próximo.' },
      { pergunta: 'O que significa Substância Candidata a Substituição?', fundamento_tecnico: 'Estatuto europeu atribuído a substâncias (ex.: compostos de cobre) sujeitas a avaliação comparativa.', impacto_na_decisao: 'Indica maior escrutínio regulamentar e tetos anuais acumulados (ex.: kg Cu/ha/ano).', aplicacao_pratica: 'Contabilizar o cobre total aplicado ao longo da campanha.', procedimento_recomendado: 'Alternar ou combinar com estratégias preventivas para reduzir a dependência química.' },
    ],
  },
  CLASSIFICACAO_5_EIXOS: {
    id: 'CLASSIFICACAO_5_EIXOS', titulo: 'Classificação Técnica (5 Eixos & Substâncias)',
    perguntas: [
      { pergunta: 'Quais são os 5 eixos de classificação fitossanitária?', fundamento_tecnico: 'Mobilidade na planta, Modo de Ação (FRAC/IRAC/HRAC), Forma de Atuação no Alvo, Natureza Química e Formulação GIFAP.', impacto_na_decisao: 'Permite escolher a estratégia correta (preventiva vs. curativa) e evitar resistências.', aplicacao_pratica: 'Um fungicida de contacto (FRAC M01) atua apenas na superfície tratada.', procedimento_recomendado: 'Alternar códigos FRAC/IRAC/HRAC diferentes em tratamentos sucessivos.' },
      { pergunta: 'O que é o equivalente em elemento ativo puro (ex.: Cu metal)?', fundamento_tecnico: 'Quantidade real de elemento ativo puro presente na formulação.', impacto_na_decisao: 'Permite comparar produtos pela mesma base de cobre ou enxofre puro por hectare.', aplicacao_pratica: 'Aplicar 2,5 kg/ha a 298 g/kg Cu deposita 0,745 kg de cobre metal/ha.', procedimento_recomendado: 'Registar o cobre metal acumulado na parcela.' },
      { pergunta: 'Como distinguir formulações GIFAP (WP, WG, SC, EC, CS, SL)?', fundamento_tecnico: 'Códigos internacionais da formulação física: pós/grânulos (WP, WG), suspensões (SC, CS) e líquidos/emulsões (EC, EW, OD, SL).', impacto_na_decisao: 'Define a ordem de adição ao depósito (W.A.L.E.S.) e o risco de entupimento.', aplicacao_pratica: 'WG dispersa com menos poeira que WP; CS liberta a substância de forma controlada.', procedimento_recomendado: 'Consultar o código GIFAP antes de misturar produtos.' },
    ],
  },
  DOSES_EPPO_3D: {
    id: 'DOSES_EPPO_3D', titulo: 'Doses EPPO PP 1/239 (GA, LWA & TRV)',
    perguntas: [
      { pergunta: 'Qual a diferença entre Dose de Solo (GA), Concentração e LWA/TRV?', fundamento_tecnico: 'GA é a dose por hectare de terreno; Concentração é em g/hL ou mL/hL; LWA e TRV ajustam à geometria 3D.', impacto_na_decisao: 'Evita sobredosagem na primavera e subdosagem em sebe densa.', aplicacao_pratica: 'Numa vinha com LWA 12.000 m²/ha, a dose EPPO multiplica-se por 1,20.', procedimento_recomendado: 'Validar sempre o limite máximo autorizado por hectare no rótulo.' },
      { pergunta: 'Como relacionar Volume de Calda (L/ha) com Concentração?', fundamento_tecnico: 'Dose (g/ha) = Concentração (g/hL) × Volume de Calda (hL/ha).', impacto_na_decisao: 'Reduzir volume de calda sem ajustar concentração reduz a dose total aplicada.', aplicacao_pratica: 'Para 2,5 kg/ha em 500 L/ha (5 hL/ha), a concentração efetiva é 500 g/hL.', procedimento_recomendado: 'Manter o volume dentro da faixa recomendada para o estádio BBCH.' },
    ],
  },
  EPI_SEGURANCA: {
    id: 'EPI_SEGURANCA', titulo: 'Segurança Alimentar (LMR/IS) & EPI por Fase',
    perguntas: [
      { pergunta: 'Como se conta o Intervalo de Segurança (IS) na prática?', fundamento_tecnico: 'O primeiro dia do IS apenas se cumpre 24 horas após o término da pulverização.', impacto_na_decisao: 'Colher antes do termo das 24 horas finais gera resíduos acima do LMR.', aplicacao_pratica: 'Terminando segunda às 10:00 com IS de 7 dias, o 7.º dia completa-se segunda seguinte às 10:00.', procedimento_recomendado: 'Registar a hora exata de fim do tratamento no caderno de campo.' },
      { pergunta: 'Quais os EPI obrigatórios em cada fase operacional?', fundamento_tecnico: 'A exposição varia entre Preparação, Aplicação, Limpeza e Reentrada.', impacto_na_decisao: 'O maior risco agudo ocorre na preparação da calda (luvas nitrilo EN 374 obrigatórias).', aplicacao_pratica: 'Na limpeza de bicos usar óculos ou viseira EN 166.', procedimento_recomendado: 'Inspecionar luvas e filtros antes de cada jornada.' },
    ],
  },
  PH_EXCECAO_CUPRICA: {
    id: 'PH_EXCECAO_CUPRICA', titulo: 'pH da Calda & Exceção Cúprica (pH ≥ 6,0)',
    perguntas: [
      { pergunta: 'Porque é proibido acidificar caldas com cobre abaixo de pH 6,0?', fundamento_tecnico: 'Em meio ácido (pH < 6,0), sais de cobre solubilizam iões livres Cu²⁺.', impacto_na_decisao: 'O excesso de Cu²⁺ provoca queimaduras foliares e carepa nos frutos.', aplicacao_pratica: 'Se a água tiver pH 5,2 e aplicar cobre, neutralizar para 6,0–7,0.', procedimento_recomendado: 'Nunca adicionar acidificantes a caldas cúpricas.' },
      { pergunta: 'O que é a hidrólise alcalina e quando ocorre?', fundamento_tecnico: 'Degradação química rápida de substâncias ativas em água alcalina (pH > 7,5).', impacto_na_decisao: 'O produto perde eficácia no depósito antes de chegar à planta.', aplicacao_pratica: 'Águas calcárias (pH 8,2) degradam rapidamente inseticidas sensíveis.', procedimento_recomendado: 'Corrigir o pH da água antes de juntar o produto (exceto com cobre).' },
    ],
  },
  WALES_MISTURA: {
    id: 'WALES_MISTURA', titulo: 'Ordem de Mistura W.A.L.E.S. & Compatibilidade',
    perguntas: [
      { pergunta: 'Qual é a sequência exata da ordem W.A.L.E.S. no depósito?', fundamento_tecnico: '1. Água/Corretores → 2. Pós/Grânulos (SP/WP/WG) → 3. Cápsulas (CS) → 4. Suspensões (SC) → 5. Emulsões/Óleos (EW/EC/OD) → 6. Solúveis/Adjuvantes (SL).', impacto_na_decisao: 'Evita grumos, gelificação, entupimento de bicos e separação de fases.', aplicacao_pratica: 'Dissolver primeiro WP com agitador ligado e só depois juntar EC.', procedimento_recomendado: 'Aguardar 2 a 3 minutos de agitação entre cada produto.' },
      { pergunta: 'Porque é incompatível misturar agentes biológicos vivos com fungicidas?', fundamento_tecnico: 'Bactérias e fungos vivos (ex.: Bacillus thuringiensis) são inativados por cobre, enxofre e pH extremo.', impacto_na_decisao: 'Anula a ação biológica do tratamento.', aplicacao_pratica: 'Aplicar produtos biológicos isoladamente entre pH 5,5 e 7,5.', procedimento_recomendado: 'Separar a aplicação biológica de tratamentos cúpricos ou com enxofre.' },
    ],
  },
  ...PPP_GUIA_TOPICS_ENV,
  PULVISCORE: PPP_GUIA_TOPIC_PULVISCORE,
  SIFITO_ESTADOS: PPP_GUIA_TOPIC_SIFITO_ESTADOS,
  CULTURA_FENOLOGIA: PPP_GUIA_TOPIC_CULTURA_FENOLOGIA,
  INIMIGO_PROTECAO_INTEGRADA: PPP_GUIA_TOPIC_INIMIGO_PI,
};
