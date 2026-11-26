export type PulviScoreClassificacao = 'EXCELENTE' | 'BOA' | 'MODERADA' | 'DEFICIENTE';
export type PulviScoreModoAfericao = 'ESTIMATIVA_REFERENCIA' | 'VALIDADO_CAMPO';

export interface PulviScorePilar {
  readonly id: string;
  readonly nome: string;
  readonly pontos: number;
  readonly maximo: number;
  readonly resumo: string;
}

export interface PulviScoreInput {
  readonly origemDadosCampo: boolean;
  readonly phAgua: number;
  readonly phAlvoMin: number;
  readonly phAlvoMax: number;
  readonly temExcecaoCuprica: boolean;
  readonly misturaCompativel: boolean;
  readonly temBloqueioRegulamentar: boolean;
  readonly bicoSdrtPct: 0 | 50 | 75 | 90;
  readonly ventoKmh: number;
  readonly distanciaAguaMetros: number;
  readonly zonaTampaoSpe3Metros: number;
  readonly deltaTC?: number;
}

export interface PulviScoreResult {
  readonly score_global: number;
  readonly classificacao: PulviScoreClassificacao;
  readonly modo_afericao: PulviScoreModoAfericao;
  readonly fiabilidade_dados_pct: number;
  readonly pilares: readonly PulviScorePilar[];
  readonly recomendacoes: readonly string[];
}

function resolveClassificacao(score: number): PulviScoreClassificacao {
  if (score >= 85) return 'EXCELENTE';
  if (score >= 68) return 'BOA';
  if (score >= 48) return 'MODERADA';
  return 'DEFICIENTE';
}

function calcPilarConformidade(input: PulviScoreInput, recs: string[]): PulviScorePilar {
  if (input.temBloqueioRegulamentar) {
    recs.push('Resolver o bloqueio regulamentar do produto antes da preparação da calda.');
    return { id: 'CONFORMIDADE', nome: 'Conformidade Regulamentar & Mistura', pontos: 0, maximo: 25, resumo: 'Bloqueio regulamentar ativo' };
  }
  if (!input.misturaCompativel) {
    recs.push('Rever incompatibilidade física/biológica na mistura de depósito.');
    return { id: 'CONFORMIDADE', nome: 'Conformidade Regulamentar & Mistura', pontos: 12, maximo: 25, resumo: 'Compatibilidade parcial' };
  }
  return { id: 'CONFORMIDADE', nome: 'Conformidade Regulamentar & Mistura', pontos: 25, maximo: 25, resumo: 'Conforme e compatível' };
}

function calcPilarQuimica(input: PulviScoreInput, recs: string[]): PulviScorePilar {
  if (input.temExcecaoCuprica && input.phAgua < 6.0) {
    recs.push('Subir o pH da água para 6,0–7,5 (Exceção Cúprica) para evitar fitotoxicidade.');
    return { id: 'QUIMICA', nome: 'Química da Calda & pH', pontos: 2, maximo: 20, resumo: 'pH ácido em calda cúprica' };
  }
  if (input.phAgua >= input.phAlvoMin && input.phAgua <= input.phAlvoMax) {
    return { id: 'QUIMICA', nome: 'Química da Calda & pH', pontos: 20, maximo: 20, resumo: 'pH na faixa ótima' };
  }
  const centro = (input.phAlvoMin + input.phAlvoMax) / 2;
  if (Math.abs(input.phAgua - centro) <= 1.2) {
    recs.push(`Ajustar pH da água para a faixa ótima (${input.phAlvoMin.toFixed(1).replace('.', ',')}–${input.phAlvoMax.toFixed(1).replace('.', ',')}).`);
    return { id: 'QUIMICA', nome: 'Química da Calda & pH', pontos: 13, maximo: 20, resumo: 'Desvio moderado de pH' };
  }
  recs.push('Corrigir o pH da água antes de adicionar produtos ao depósito.');
  return { id: 'QUIMICA', nome: 'Química da Calda & pH', pontos: 6, maximo: 20, resumo: 'pH fora da faixa ideal' };
}

function calcPilarDeriva(input: PulviScoreInput, recs: string[]): PulviScorePilar {
  const ventoPts =
    input.ventoKmh <= 8 ? 15 : input.ventoKmh <= 12 ? 12 : input.ventoKmh <= 15 ? 8 : input.ventoKmh <= 20 ? 3 : 0;
  const sdrtPts = input.bicoSdrtPct === 90 ? 10 : input.bicoSdrtPct === 75 ? 8 : input.bicoSdrtPct === 50 ? 6 : 2;
  const deltaPenalty = input.deltaTC !== undefined && (input.deltaTC < 2 || input.deltaTC > 10) ? 3 : 0;
  const pontos = Math.max(0, Math.min(25, ventoPts + sdrtPts - deltaPenalty));

  if (input.ventoKmh > 15) recs.push('Vento acima de 15,0 km/h: adiar aplicação para evitar deriva excessiva.');
  if (input.bicoSdrtPct < 75) recs.push('Adotar bico anti-deriva SDRT 75% ou 90% para elevar o controlo de deriva.');
  if (deltaPenalty > 0) recs.push('ΔT fora da janela ideal (2,0–10,0 °C): preferir início da manhã ou entardecer.');

  return {
    id: 'DERIVA',
    nome: 'Controlo de Deriva & Meteorologia',
    pontos,
    maximo: 25,
    resumo: `SDRT ${input.bicoSdrtPct}% · Vento ${input.ventoKmh.toFixed(1).replace('.', ',')} km/h`,
  };
}

function calcPilarAmbiente(input: PulviScoreInput, recs: string[]): PulviScorePilar {
  const spe3 = Math.max(1, input.zonaTampaoSpe3Metros);
  if (input.distanciaAguaMetros >= spe3) {
    return { id: 'AMBIENTE', nome: 'Segurança Ambiental & Zonas Sensíveis', pontos: 15, maximo: 15, resumo: 'Zona tampão SPe3 cumprida' };
  }
  if (input.distanciaAguaMetros >= spe3 * 0.75 && input.bicoSdrtPct >= 50) {
    recs.push(`Aumentar a distância à linha de água para ≥ ${spe3} m (SPe3).`);
    return { id: 'AMBIENTE', nome: 'Segurança Ambiental & Zonas Sensíveis', pontos: 10, maximo: 15, resumo: 'Margem próxima do limite SPe3' };
  }
  recs.push(`Respeitar a zona tampão mínima de ${spe3} m junto a linhas de água e zonas sensíveis.`);
  return { id: 'AMBIENTE', nome: 'Segurança Ambiental & Zonas Sensíveis', pontos: 3, maximo: 15, resumo: 'Abaixo da zona tampão SPe3' };
}

function calcPilarAfericao(origemDadosCampo: boolean, recs: string[]): PulviScorePilar {
  if (origemDadosCampo) {
    return { id: 'AFERICAO', nome: 'Rigor de Medição no Campo', pontos: 15, maximo: 15, resumo: 'Validado no campo (88%)' };
  }
  recs.push('Medir pH da água, vento local e distância efetiva no campo para validar o índice (88% fiabilidade).');
  return { id: 'AFERICAO', nome: 'Rigor de Medição no Campo', pontos: 4, maximo: 15, resumo: 'Estimativa de referência (60%)' };
}

/**
 * Motor puro de cálculo do PulviScore (0–100) em 5 pilares operacionais e regulamentares.
 */
export function calcularPulviScore(input: PulviScoreInput): PulviScoreResult {
  const recomendacoes: string[] = [];
  const pilares: PulviScorePilar[] = [
    calcPilarConformidade(input, recomendacoes),
    calcPilarQuimica(input, recomendacoes),
    calcPilarDeriva(input, recomendacoes),
    calcPilarAmbiente(input, recomendacoes),
    calcPilarAfericao(input.origemDadosCampo, recomendacoes),
  ];

  const scoreGlobal = Math.max(0, Math.min(100, pilares.reduce((acc, p) => acc + p.pontos, 0)));
  return {
    score_global: scoreGlobal,
    classificacao: resolveClassificacao(scoreGlobal),
    modo_afericao: input.origemDadosCampo ? 'VALIDADO_CAMPO' : 'ESTIMATIVA_REFERENCIA',
    fiabilidade_dados_pct: input.origemDadosCampo ? 88 : 60,
    pilares,
    recomendacoes,
  };
}
