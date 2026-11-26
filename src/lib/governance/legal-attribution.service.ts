import { getDataSourceById } from '../../config/data-sources.config.ts';

export type NivelRiscoLegal = 'BAIXO' | 'MEDIO' | 'ALTO' | 'CRITICO';

const DISCLAIMERS_POR_RISCO: Readonly<Record<NivelRiscoLegal, string>> = {
  BAIXO:
    'Informação de apoio técnico DATERRA Smart. Não substitui a leitura integral do Rótulo Oficial do produto fitofarmacêutico.',
  MEDIO:
    'Atenção: dados de apoio à decisão. Verifique sempre a dose, cultura autorizada e intervalo de segurança no Rótulo Oficial do produto fitofarmacêutico (SIFITO / DGAV).',
  ALTO:
    'Aviso de risco elevado: a DATERRA Smart fornece suporte técnico, mas é obrigatório cumprir rigorosamente as condições de utilização e medidas de mitigação do Rótulo Oficial (SIFITO / AgriGuide).',
  CRITICO:
    'RISCO CRÍTICO (ex.: polinizadores, deriva ou proteção de águas): a DATERRA Smart fornece apenas dados de apoio. As restrições legais e proibições do Rótulo Oficial do produto fitofarmacêutico (AgriGuide / SIFITO / DGAV) prevalecem legalmente em todas as circunstâncias.',
};

/**
 * Devolve o aviso legal padronizado ("Não substitui o Rótulo Oficial") para o nível de risco indicado.
 */
export function getDisclaimerParaRisco(nivelRisco: NivelRiscoLegal): string {
  return DISCLAIMERS_POR_RISCO[nivelRisco];
}

/**
 * Resolve os textos obrigatórios de atribuição legal para exibição na UI e exports B2B.
 * Ignora identificadores inválidos ou desconhecidos de forma segura e evita duplicados.
 */
export function getAtribuicaoParaEcra(sourceIds: readonly string[]): string[] {
  const seen = new Set<string>();
  const attributions: string[] = [];

  for (const id of sourceIds) {
    const source = getDataSourceById(id);
    if (!source || seen.has(source.texto_atribuicao)) {
      continue;
    }
    seen.add(source.texto_atribuicao);
    attributions.push(source.texto_atribuicao);
  }

  return attributions;
}

function splitEntityAndTitle(entidade: string): { autor: string; titulo: string } {
  const match = /^(.+?)\s*\(([^()]+)\)\s*$/.exec(entidade);
  if (match) {
    return { autor: match[1].trim(), titulo: match[2].trim() };
  }
  return { autor: entidade.trim(), titulo: entidade.trim() };
}

function formatDatePt(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Gera uma referência bibliográfica em formato APA para a Academia DATERRA e relatórios técnicos.
 * Devolve `null` caso a fonte não exista na matriz canónica ou a data seja inválida.
 */
export function gerarReferenciaBibliograficaAPA(
  sourceId: string,
  dataAcesso: Date,
): string | null {
  if (!(dataAcesso instanceof Date) || Number.isNaN(dataAcesso.getTime())) {
    return null;
  }

  const source = getDataSourceById(sourceId);
  if (!source) {
    return null;
  }

  const { autor, titulo } = splitEntityAndTitle(source.entidade);
  const ano = dataAcesso.getFullYear();
  const dataFormatada = formatDatePt(dataAcesso);
  const urlPrincipal = source.urls[0];

  return `${autor} (${ano}). ${titulo}. Recuperado em ${dataFormatada} de ${urlPrincipal}`;
}
