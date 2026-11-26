import type { FichaExplicativaTecnica } from '../models/enriquecimento-cientifico.schema.ts';
import type {
  DimensaoIdentidadeProduto,
  TipoFormulacaoGifap,
} from '../models/identidade-core.schema.ts';

export type SeveridadeCompatibilidade = 'INFO' | 'ATENCAO' | 'BLOQUEIO';

export interface OpcoesMisturaCalda {
  readonly phAguaInicial: number;
  readonly temperaturaArC?: number;
  readonly aplicarOleoAdjuvante?: boolean;
  readonly volumeBaixoUav?: boolean;
}

export interface AlertaCompatibilidadeCalda {
  readonly codigo: string;
  readonly severidade: SeveridadeCompatibilidade;
  readonly mensagem: string;
  readonly ficha_explicativa: FichaExplicativaTecnica;
}

export interface OrdemWalesItem {
  readonly ordem: number;
  readonly apv_acm: string;
  readonly nome_comercial: string;
  readonly formulacao: TipoFormulacaoGifap | 'OUTRO';
}

export interface ResultadoCompatibilidadeCalda {
  readonly ordem_wales: OrdemWalesItem[];
  readonly ph_alvo_recomendado: { readonly min: number; readonly max: number };
  readonly compativel: boolean;
  readonly alertas: AlertaCompatibilidadeCalda[];
}

const WALES_PRIORITY: Record<TipoFormulacaoGifap | 'OUTRO', number> = {
  SP: 1, WP: 1, WG: 1, CS: 2, SC: 3, EW: 4, EC: 4, OD: 4, SL: 5, OUTRO: 6,
};

const VALID_GIFAP = new Set<string>(['WP', 'WG', 'SP', 'EC', 'SC', 'SL', 'EW', 'CS', 'OD']);
const COPPER_CAS = new Set(['1332-40-7', '20427-59-2', '7758-98-7', '1317-39-1']);

function resolveFormulacao(p: DimensaoIdentidadeProduto): TipoFormulacaoGifap | 'OUTRO' {
  if (p.tipo_formulacao_gifap) return p.tipo_formulacao_gifap;
  const raw = p.tipo_formulacao?.trim().toUpperCase() ?? '';
  return VALID_GIFAP.has(raw) ? (raw as TipoFormulacaoGifap) : 'OUTRO';
}

function hasCopper(p: DimensaoIdentidadeProduto): boolean {
  return (
    /cobre|c[uú]prico|bordalesa|copper/.test(p.nome_comercial.toLowerCase()) ||
    p.substancias_ativas.some(
      (s) =>
        (s.substancia.cas_number && COPPER_CAS.has(s.substancia.cas_number)) ||
        /cobre|copper/.test(s.substancia.nome_comum_iso.toLowerCase()),
    )
  );
}

function hasSulfur(p: DimensaoIdentidadeProduto): boolean {
  return (
    /enxofre|sulfur/.test(p.nome_comercial.toLowerCase()) ||
    p.substancias_ativas.some(
      (s) => s.substancia.cas_number === '7704-34-9' || /enxofre|sulfur/.test(s.substancia.nome_comum_iso.toLowerCase()),
    )
  );
}

function hasGroup(p: DimensaoIdentidadeProduto, prefix: string): boolean {
  return (p.grupos_resistencia ?? []).some((g) => g.toUpperCase().replace(/\s+/g, ' ').includes(prefix.toUpperCase()));
}

function isFungicide(p: DimensaoIdentidadeProduto): boolean {
  const cat = p.categoria_fitossanitaria?.toLowerCase() ?? '';
  return cat.includes('fungicida') || (p.grupos_resistencia ?? []).some((g) => g.toUpperCase().startsWith('FRAC'));
}

function pushAlert(
  alertas: AlertaCompatibilidadeCalda[],
  codigo: string,
  severidade: SeveridadeCompatibilidade,
  mensagem: string,
  o_que_e: string,
  porque_importa: string,
  o_que_fazer: string,
): void {
  alertas.push({ codigo, severidade, mensagem, ficha_explicativa: { o_que_e, porque_importa, o_que_fazer } });
}

/**
 * Motor puro de compatibilidade física, química e biológica de calda no depósito (W.A.L.E.S.).
 */
export function avaliarMisturaCalda(
  produtos: readonly DimensaoIdentidadeProduto[],
  opcoes: OpcoesMisturaCalda,
): ResultadoCompatibilidadeCalda {
  const alertas: AlertaCompatibilidadeCalda[] = [];
  const formSet = new Set(produtos.map(resolveFormulacao));
  const contemCobre = produtos.some(hasCopper);
  const contemEnxofre = produtos.some(hasSulfur);
  const phAlvo = contemCobre ? { min: 6.0, max: 7.0 } : { min: 5.0, max: 6.5 };

  const ordemWales = [...produtos]
    .map((p) => ({ p, formulacao: resolveFormulacao(p) }))
    .sort((a, b) => WALES_PRIORITY[a.formulacao] - WALES_PRIORITY[b.formulacao])
    .map((item, idx) => ({
      ordem: idx + 1,
      apv_acm: item.p.apv_acm,
      nome_comercial: item.p.nome_comercial,
      formulacao: item.formulacao,
    }));

  if (contemCobre && opcoes.phAguaInicial < 6.0) {
    pushAlert(alertas, 'EXCECAO_CUPRICA_PH', 'BLOQUEIO',
      'Exceção Cúprica: água inicial abaixo de pH 6,0 solubiliza Cu2+ com risco severo de fitotoxicidade.',
      'Solubilização ácida de iões de cobre (Cu2+).',
      'Caldas cúpricas abaixo de pH 6,0 queimam folhas e frutos.',
      'Manter ou corrigir o pH da calda no depósito para o intervalo 6,0–7,0.');
  }
  if (formSet.has('CS') && formSet.has('EC')) {
    pushAlert(alertas, 'INCOMP_FISICA_CS_EC', 'BLOQUEIO',
      'Incompatibilidade física crítica: formulações CS (microcápsulas) não devem ser misturadas com EC.',
      'Ruptura da parede polimérica das microcápsulas (CS) pelos solventes orgânicos do EC.',
      'Liberta a substância ativa de imediato no depósito, causando floculação e fitotoxicidade.',
      'Aplicar em separado ou substituir o EC por formulação SC/WG.');
  }
  if (formSet.has('EC') && (formSet.has('WP') || formSet.has('SC'))) {
    pushAlert(alertas, 'JAR_TEST_EC_WP_SC', 'ATENCAO',
      'Mistura EC com WP/SC exige teste de frasco (Jar Test) e ordem rigorosa W.A.L.E.S.',
      'Risco de separação de fases entre sólidos suspensos (WP/SC) e emulsionáveis (EC).',
      'Pode entupir filtros e bicos durante a pulverização.',
      'Efetuar Jar Test prévio de 15 minutos e manter agitação contínua no depósito.');
  }
  if (formSet.has('OD') && formSet.has('SL')) {
    pushAlert(alertas, 'AGITACAO_OD_SL', 'ATENCAO',
      'Mistura OD (dispersão em óleo) com SL requer pré-diluição e agitação contínua.',
      'Diferença de polaridade entre dispersão oleosa (OD) e concentrado solúvel (SL).',
      'Sem agitação constante ocorre inversão de fase ou cremeação.',
      'Adicionar OD antes do SL e manter o agitador ligado até esvaziar o depósito.');
  }
  if (opcoes.volumeBaixoUav && formSet.has('WP')) {
    pushAlert(alertas, 'WP_BAIXO_VOLUME_UAV', 'BLOQUEIO',
      'Pós molháveis (WP) são incompatíveis com aplicação em baixo volume / drone UAV.',
      'Suspensão sólida em calda muito concentrada.',
      'Causa entupimento imediato de bicos de baixo débito em UAV.',
      'Utilizar formulações líquidas (SC, SL, EW) autorizadas para baixo volume.');
  }
  const temMicroorganismo = produtos.some((p) => p.natureza_quimica === 'BIOLOGICO_MICRORGANISMO');
  if (temMicroorganismo && (contemCobre || contemEnxofre || produtos.some(isFungicide) || opcoes.phAguaInicial < 5.0 || opcoes.phAguaInicial > 8.5)) {
    pushAlert(alertas, 'INCOMP_BIOLOGICA_MICRORGANISMO', 'BLOQUEIO',
      'Agente biológico vivo incompatível com fungicidas, cobre, enxofre ou pH extremo.',
      'Inativação biológica de esporos/células vivas (ex.: Bacillus thuringiensis).',
      'Anula por completo a eficácia do produto fitofarmacêutico biológico.',
      'Aplicar o microrganismo isoladamente com pH entre 5,5 e 7,5.');
  }
  if (produtos.some((p) => hasGroup(p, 'HRAC 1')) && produtos.some((p) => hasGroup(p, 'HRAC 4'))) {
    pushAlert(alertas, 'ANTAGONISMO_HRAC_1_4', 'ATENCAO',
      'Antagonismo herbicida conhecido entre inibidores ACCase (HRAC 1) e auxinas sintéticas (HRAC 4).',
      'Redução da translocação do graminicida (HRAC 1) na presença de auxinas (HRAC 4).',
      'Diminui o controlo de infestantes gramíneas.',
      'Separar as aplicações por 5 a 7 dias ou ajustar conforme rótulo.');
  }
  if (opcoes.aplicarOleoAdjuvante && produtos.some((p) => p.mobilidade_planta === 'CONTACTO')) {
    pushAlert(alertas, 'CONTACTO_COM_OLEO', 'ATENCAO',
      'Uso de óleo/penetrante com produto de contacto pode causar fitotoxicidade foliar.',
      'Quebra da cutícula cerosa foliar por adjuvante oleoso.',
      'Facilita a entrada excessiva de substâncias de contacto nos tecidos.',
      'Evitar óleos penetrantes com produtos de contacto em tecidos jovens.');
  }
  if (contemEnxofre && opcoes.aplicarOleoAdjuvante && (opcoes.temperaturaArC ?? 0) > 28) {
    pushAlert(alertas, 'ENXOFRE_OLEO_CALOR', 'BLOQUEIO',
      'Enxofre com óleo acima de 28 °C provoca queimadura foliar severa.',
      'Reação térmica e penetração cuticular do enxofre em presença de óleo.',
      'Causa necrose foliar e queda de folhas/frutos.',
      'Não misturar enxofre com óleos e respeitar intervalo mínimo de 14–21 dias.');
  }

  return {
    ordem_wales: ordemWales,
    ph_alvo_recomendado: phAlvo,
    compativel: !alertas.some((a) => a.severidade === 'BLOQUEIO'),
    alertas,
  };
}
