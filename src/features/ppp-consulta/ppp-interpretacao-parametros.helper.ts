export function formatSolubilidadePt(val?: number | null): string {
  if (val === undefined || val === null || !Number.isFinite(val) || val <= 0) return 'N/D';
  const decimals = val < 0.01 ? 4 : val < 1 ? 3 : val < 100 ? 2 : 0;
  const formatted = new Intl.NumberFormat('pt-PT', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false }).format(val);
  return decimals === 0 ? `${formatted.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} mg/L (20 °C)` : `${formatted} mg/L (20 °C)`;
}

export function formatKocPt(koc?: number | null): string {
  if (koc === undefined || koc === null || !Number.isFinite(koc)) return 'N/D';
  return Math.round(koc).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function interpretarSolubilidadePratica(val?: number | null): string {
  if (val === undefined || val === null || val <= 0) return 'Sem dado de solubilidade em água.';
  if (val < 1) return 'Muito pouco solúvel — exige agitação contínua no depósito e atenção ao risco de sedimentação.';
  if (val <= 100) return 'Solubilidade moderada — mistura estável com agitação hidráulica normal.';
  return 'Elevada solubilidade — dissolução rápida na calda; maior vulnerabilidade à lavagem após chuva intensa.';
}

export function interpretarChuvaPratica(horas?: number | null, classe?: string): string {
  if (horas === undefined || horas === null) return 'Tempo mínimo sem precipitação após aplicação.';
  const cls = classe ? `${classe}. ` : '';
  if (horas <= 2) return `${cls}Secagem e fixação rápidas na folhagem após a pulverização.`;
  if (horas <= 4) return `${cls}Assegurar intervalo seco intermédio antes de chuva ou rega por aspersão.`;
  return `${cls}Produto de superfície sensível à lavagem; evitar aplicar com previsão de chuva próxima.`;
}

export function interpretarLogKowPratico(logKow?: number | null): string {
  if (logKow === undefined || logKow === null) return 'Afinidade óleo/água (absorção na cutícula).';
  if (logKow < 1) return 'Hidrófilo — elevada afinidade à água, absorção radicular/xilemática preferencial.';
  if (logKow <= 3) return 'Equilíbrio óleo/água — favorece penetração translaminar e circulação na planta.';
  return 'Lipofílico — forte retenção nas ceras da cutícula foliar e maior resistência ao arrastamento.';
}

export function interpretarPkaPratico(pka?: number | null, pkaNota?: string): string {
  if (pka === undefined || pka === null) {
    return pkaNota ? `${pkaNota} — eficácia química estável perante pequenas variações de pH.` : 'Grau de ionização na calda.';
  }
  if (pka < 5) return 'Ácido fraco — água alcalina ioniza a molécula, reduzindo a penetração através da cutícula.';
  if (pka <= 8) return 'Ionização sensível perto da neutralidade — respeitar rigorosamente o pH recomendado na calda.';
  return 'Caráter básico/pouco ionizado em pH neutro — ajustar pH apenas se recomendado pelo rótulo.';
}

export function interpretarHidrolisePratica(alerta?: boolean): string {
  return alerta
    ? 'Sensível à água alcalina (pH > 7,5) — degrada-se rapidamente no depósito se não acidificar antes da mistura.'
    : 'Estável em pH neutro — baixo risco de perda de eficácia química antes da aplicação.';
}

export function interpretarGusPratico(gus?: number | null, classificacao?: string | null): string {
  if (gus === undefined || gus === null) return `Risco de lixiviação: ${classificacao ?? 'N/D'}.`;
  if (gus > 2.8) return `Lixiviação ${classificacao ?? 'elevada'} — proteger solos arenosos e perímetros de captação de água.`;
  if (gus >= 1.8) return `Risco ${classificacao ?? 'intermédio'} de transição para águas subterrâneas.`;
  return `Lixiviação ${classificacao ?? 'baixa'} — molécula pouco móvel para lençóis freáticos.`;
}

export function interpretarDt50Pratico(dt50?: number | null): string {
  if (dt50 === undefined || dt50 === null || dt50 <= 0) return 'Sem dado de persistência no solo.';
  if (dt50 < 15) return 'Degradação rápida no solo — reduzido risco de persistência para culturas seguintes.';
  if (dt50 <= 60) return 'Persistência moderada no solo — observar intervalos entre rotações sensíveis.';
  return 'Persistência prolongada no solo — verificar restrições de rotação e sucessão cultural.';
}

export function interpretarKocPratico(koc?: number | null): string {
  if (koc === undefined || koc === null) return 'Retenção na matéria orgânica e argilas.';
  if (koc < 100) return 'Fraca adsorção — molécula móvel na solução do solo e sujeita a arrastamento.';
  if (koc <= 1000) return 'Adsorção moderada — equilíbrio entre disponibilidade no solo e retenção orgânica.';
  return 'Fortemente adsorvido ao solo e matéria orgânica — mobilidade praticamente nula.';
}

export function interpretarToxHumanaPratica(tipo: 'ADI' | 'ARfD' | 'AOEL'): string {
  if (tipo === 'ADI') return 'Limiar crónico diário para consumidor — garantido cumprindo o Intervalo de Segurança.';
  if (tipo === 'ARfD') return 'Limiar de exposição aguda na dieta — nunca colher antes do término do IS.';
  return 'Limiar seguro para aplicador — obrigatório usar EPI na preparação, aplicação e limpeza.';
}
