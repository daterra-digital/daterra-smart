import type { DimensaoIdentidadeProduto, NaturezaQuimica } from '../../models/identidade-core.schema.ts';

export interface ElementoPuroResult {
  readonly equivalente_elemento_puro?: number;
  readonly unidade_elemento_puro?: string;
}

export interface Dose3dResult {
  readonly dose_eppo_lwa: string;
  readonly dose_eppo_trv: string;
}

/**
 * Calcula automaticamente o equivalente em elemento ativo puro (ex.: cobre metálico, enxofre).
 */
export function calcularEquivalenteElementoPuro(
  nomeSubstancia: string,
  concentracao: number,
  unidade: string,
): ElementoPuroResult {
  const norm = nomeSubstancia.toLowerCase();
  if (concentracao <= 0) return {};
  if (norm.includes('oxicloreto de cobre')) {
    return { equivalente_elemento_puro: Number((concentracao * 0.595).toFixed(1)), unidade_elemento_puro: `${unidade} Cu` };
  }
  if (norm.includes('hidróxido de cobre') || norm.includes('hidroxido de cobre')) {
    return { equivalente_elemento_puro: Number((concentracao * 0.65).toFixed(1)), unidade_elemento_puro: `${unidade} Cu` };
  }
  if (norm.includes('sulfato de cobre')) {
    return { equivalente_elemento_puro: Number((concentracao * 0.254).toFixed(1)), unidade_elemento_puro: `${unidade} Cu` };
  }
  if (norm === 'enxofre' || norm.includes('enxofre')) {
    return { equivalente_elemento_puro: concentracao, unidade_elemento_puro: `${unidade} S` };
  }
  return {};
}

/**
 * Calcula o Índice GUS de lixiviação: log10(DT50) * (4 - log10(Koc)).
 */
export function calcularIndiceGus(dt50SoloDias: number, koc: number): number {
  if (dt50SoloDias <= 0 || koc <= 0) return 0;
  const gus = Math.log10(dt50SoloDias) * (4 - Math.log10(koc));
  return Number(gus.toFixed(2));
}

function inferirNaturezaQuimica(produto: DimensaoIdentidadeProduto): NaturezaQuimica {
  if (produto.natureza_quimica) return produto.natureza_quimica;
  const nomes = produto.substancias_ativas.map((s) => s.substancia.nome_comum_iso.toLowerCase()).join(' ');
  if (nomes.includes('bacillus') || nomes.includes('trichoderma') || nomes.includes('beauveria')) {
    return 'BIOLOGICO_MICRORGANISMO';
  }
  if (nomes.includes('cobre') || nomes.includes('enxofre')) return 'INORGANICO';
  return 'ORGANICO_SINTESE';
}

/**
 * Enriquece os 5 eixos e equivalentes em elemento puro sem mutar o objeto original.
 */
export function enriquecerProdutoCientifico(
  produto: DimensaoIdentidadeProduto,
): DimensaoIdentidadeProduto {
  const substanciasEnriquecidas = produto.substancias_ativas.map((item) => {
    if (item.equivalente_elemento_puro !== undefined) return item;
    const eq = calcularEquivalenteElementoPuro(
      item.substancia.nome_comum_iso,
      item.concentracao,
      item.unidade_concentracao,
    );
    return { ...item, ...eq };
  });

  return {
    ...produto,
    natureza_quimica: inferirNaturezaQuimica(produto),
    mobilidade_planta: produto.mobilidade_planta ?? 'CONTACTO',
    substancias_ativas: substanciasEnriquecidas,
  };
}

/**
 * Calcula a Dose Harmonizada 3D (LWA / TRV) segundo o referencial EPPO PP 1/239.
 */
export function calcularDoseHarmonizada3d(
  doseSoloMin: number,
  doseSoloMax: number,
  unidadeGa: string,
): Dose3dResult {
  const media = Math.max(0, (doseSoloMin + doseSoloMax) / 2);
  const unidadeBase = unidadeGa.replace('/ha', '').trim() || 'kg';
  const lwa = (media * 0.72).toFixed(2).replace('.', ',');
  const trv = (media * 0.28).toFixed(2).replace('.', ',');
  return {
    dose_eppo_lwa: `${lwa} ${unidadeBase} / 10.000 m² LWA`,
    dose_eppo_trv: `${trv} ${unidadeBase} / 10.000 m³ TRV`,
  };
}
