export type DurezaAguaTipo = 'MACIA' | 'MEDIA' | 'DURA';
export type CorretorAcidoTipo = 'CITRICO' | 'FOSFORICO_75' | 'COMERCIAL';

export const DUREZAS_AGUA_OPTIONS: ReadonlyArray<{ readonly id: DurezaAguaTipo; readonly label: string; readonly bufferFactor: number }> = [
  { id: 'MACIA', label: 'Água Macia (< 100 mg/L CaCO₃)', bufferFactor: 0.7 },
  { id: 'MEDIA', label: 'Água Média (100–250 mg/L)', bufferFactor: 1.0 },
  { id: 'DURA', label: 'Água Dura / Calcária (> 250 mg/L)', bufferFactor: 1.65 },
];

export const CORRETORES_ACIDO_OPTIONS: ReadonlyArray<{ readonly id: CorretorAcidoTipo; readonly label: string; readonly unidade: 'g' | 'mL'; readonly fator100L: number }> = [
  { id: 'CITRICO', label: 'Ácido Cítrico (g)', unidade: 'g', fator100L: 28 },
  { id: 'FOSFORICO_75', label: 'Ácido Fosfórico 75% (mL)', unidade: 'mL', fator100L: 16 },
  { id: 'COMERCIAL', label: 'Corretor Comercial (mL)', unidade: 'mL', fator100L: 35 },
];

export interface ResultadoCorrecaoAcido {
  readonly isComplete: boolean;
  readonly estado: 'INCOMPLETO' | 'ADEQUADO' | 'NECESSITA_ACIDIFICACAO' | 'BLOQUEIO_CUPRICO' | 'ACIDO_NAO_ACIDIFICAR';
  readonly statusLabel: string;
  readonly phOtimoMin: number;
  readonly phOtimoMax: number;
  readonly phAlvo: number;
  readonly dosePorHl: number;
  readonly totalDeposito: number;
  readonly unidade: 'g' | 'mL';
  readonly corretorLabel: string;
  readonly mensagem: string;
}

export function calcularCorrecaoAcidoCalda(opts: {
  readonly phMedido: number | null;
  readonly depositoL: number | null;
  readonly dureza: DurezaAguaTipo;
  readonly corretor: CorretorAcidoTipo;
  readonly temCobre: boolean;
  readonly hidroliseAlerta: boolean;
  readonly phIdealMin?: number;
  readonly phIdealMax?: number;
}): ResultadoCorrecaoAcido {
  const phOtimoMin = opts.temCobre ? Math.max(6.0, opts.phIdealMin ?? 6.0) : (opts.phIdealMin ?? 5.5);
  const phOtimoMax = opts.phIdealMax ?? (opts.temCobre ? 7.5 : 7.0);
  const phAlvo = opts.temCobre
    ? Math.max(6.2, Math.round(((phOtimoMin + phOtimoMax) / 2) * 10) / 10)
    : Math.round(((phOtimoMin + phOtimoMax) / 2) * 10) / 10;
  const corr = CORRETORES_ACIDO_OPTIONS.find((c) => c.id === opts.corretor) ?? CORRETORES_ACIDO_OPTIONS[0];
  const dur = DUREZAS_AGUA_OPTIONS.find((d) => d.id === opts.dureza) ?? DUREZAS_AGUA_OPTIONS[1];

  if (opts.phMedido === null || opts.depositoL === null || opts.depositoL <= 0) {
    return {
      isComplete: false, estado: 'INCOMPLETO', statusLabel: 'Preencha pH Medido e Depósito',
      phOtimoMin, phOtimoMax, phAlvo, dosePorHl: 0, totalDeposito: 0,
      unidade: corr.unidade, corretorLabel: corr.label,
      mensagem: 'Introduza o pH medido da água e a capacidade do depósito para calcular a dose exata de corretor ácido.',
    };
  }

  if (opts.temCobre && opts.phMedido < 6.0) {
    return {
      isComplete: true, estado: 'BLOQUEIO_CUPRICO', statusLabel: 'Bloqueio Cúprico: Não acidificar abaixo de pH 6,0',
      phOtimoMin, phOtimoMax, phAlvo, dosePorHl: 0, totalDeposito: 0,
      unidade: corr.unidade, corretorLabel: corr.label,
      mensagem: 'Produto cúprico em água ácida: proibido adicionar ácido pelo risco de libertação de iões Cu²⁺ e fitotoxicidade foliar.',
    };
  }

  if (opts.phMedido >= phOtimoMin && opts.phMedido <= phOtimoMax) {
    return {
      isComplete: true, estado: 'ADEQUADO', statusLabel: 'pH da Calda Adequado',
      phOtimoMin, phOtimoMax, phAlvo, dosePorHl: 0, totalDeposito: 0,
      unidade: corr.unidade, corretorLabel: corr.label,
      mensagem: 'Água dentro da faixa química recomendada para esta substância ativa. Sem necessidade de acidificação.',
    };
  }

  if (opts.phMedido < phOtimoMin) {
    return {
      isComplete: true, estado: 'ACIDO_NAO_ACIDIFICAR', statusLabel: 'Água ácida: Não adicionar acidificante',
      phOtimoMin, phOtimoMax, phAlvo, dosePorHl: 0, totalDeposito: 0,
      unidade: corr.unidade, corretorLabel: corr.label,
      mensagem: 'O pH encontra-se abaixo do limite ótimo recomendado. Não adicione ácido à calda.',
    };
  }

  const deltaPh = Math.max(0, opts.phMedido - phAlvo);
  const dosePorHl = Math.round(corr.fator100L * dur.bufferFactor * deltaPh * 10) / 10;
  const totalDeposito = Math.round(dosePorHl * (opts.depositoL / 100) * 10) / 10;
  const avisoHidr = opts.hidroliseAlerta ? ' Atenção: substância sensível a hidrólise alcalina — corrigir antes de juntar o produto.' : '';
  const avisoCu = opts.temCobre ? ' Nunca descer abaixo de pH 6,0 com cobre.' : '';

  return {
    isComplete: true, estado: 'NECESSITA_ACIDIFICACAO', statusLabel: 'Necessita Acidificação',
    phOtimoMin, phOtimoMax, phAlvo, dosePorHl, totalDeposito,
    unidade: corr.unidade, corretorLabel: corr.label,
    mensagem: `Corrigir água para alvo pH ${String(phAlvo).replace('.', ',')} antes de adicionar o produto.${avisoHidr}${avisoCu}`,
  };
}
