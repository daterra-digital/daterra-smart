import type { GuiaTopicFicha } from './ppp-guia-topics';

export const PPP_GUIA_TOPIC_SIFITO_ESTADOS: GuiaTopicFicha = {
  id: 'SIFITO_ESTADOS',
  titulo: 'Categorias SIFITO / DGAV (Em Vigor, Graça & Interditos)',
  perguntas: [
    {
      pergunta: 'Qual é a diferença entre Em Vigor, Venda Permitida, Só Uso Permitido e Interdita?',
      fundamento_tecnico: 'O SIFITO/DGAV segrega produtos e finalidades em 4 estados legais: Em Vigor (comercialização e aplicação plenas), Cancelada com Venda Permitida (esgotamento comercial e uso dentro dos prazos-limite), Cancelada com Venda Interdita mas Uso Permitido (proibido vender, permitido aplicar existências em armazém até à data limite) e Interdita (venda e utilização totalmente proibidas).',
      impacto_na_decisao: 'Aplicar um produto ou finalidade cujo prazo de utilização expirou (Interdita) constitui contraordenação ambiental e invalida a rastreabilidade da colheita.',
      aplicacao_pratica: 'Mesmo num produto Em Vigor, verifique se a finalidade específica (Cultura + Inimigo) também não foi cancelada individualmente.',
      procedimento_recomendado: 'Conferir sempre as datas de Limite de Comercialização e Limite de Aplicação no separador Autorização antes de preparar a calda.',
    },
  ],
};
