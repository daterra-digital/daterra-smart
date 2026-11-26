export function hintHidrolise(alerta?: boolean): string {
  return alerta
    ? 'Degradação em água alcalina (pH > 7,5).'
    : 'Estável em pH neutro.';
}

export function hintPka(_pka?: number): string {
  return 'Grau de ionização na calda.';
}

export function hintLogKow(_logKow?: number): string {
  return 'Afinidade óleo/água (absorção foliar).';
}

export function hintSolubilidade(_sol?: number): string {
  return 'Capacidade de dissolução em água.';
}

export function hintChuva(_horas?: number): string {
  return 'Tempo necessário sem chuva.';
}

export function hintGus(classificacao?: string | null): string {
  return `Risco de lixiviação: ${classificacao ?? 'N/D'}.`;
}

export function hintDt50(_dt50?: number): string {
  return 'Tempo de degradação no solo.';
}

export function hintKoc(_koc?: number): string {
  return 'Retenção na matéria orgânica.';
}

export function hintAbelhas(ld50?: number): string {
  if (ld50 === undefined) return 'Toxicidade aguda para abelhas.';
  if (ld50 < 2) return 'Risco elevado em floração.';
  if (ld50 < 11) return 'Aplicar fora do voo apícola.';
  return 'Baixa toxicidade aguda (cumprir SPe8).';
}

export function hintAquatica(lc50?: number): string {
  if (lc50 === undefined) return 'Toxicidade para organismos aquáticos.';
  if (lc50 < 1) return 'Cumprir zona tampão rigorosa.';
  if (lc50 <= 10) return 'Evitar deriva para linhas de água.';
  return 'Baixa toxicidade aquática relativa.';
}

export function hintToxHumana(tipo: 'ADI' | 'ARfD' | 'AOEL'): string {
  if (tipo === 'ADI') return 'Dose diária admissível (consumidor).';
  if (tipo === 'ARfD') return 'Dose de referência aguda.';
  return 'Exposição aceitável do operador.';
}
