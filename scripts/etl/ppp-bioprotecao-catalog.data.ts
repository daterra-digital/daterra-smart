import { BIOSTASIA_RAW_CATALOG, type RawBiostasiaProduct } from './data/biostasia-raw.data.ts';

export interface RawBioprotecaoFinalidade {
  readonly eppo_cultura: string; readonly nome_cultura_pt: string; readonly eppo_inimigo: string;
  readonly nome_inimigo_pt: string; readonly dose_min: number; readonly dose_max: number;
  readonly unidade_ga: string; readonly volume_calda_min: number; readonly volume_calda_max: number;
  readonly bbch: string; readonly condicoes: string;
}

export interface RawBioprotecaoEntrada {
  readonly id: string; readonly nome_comercial: string; readonly marca: string; readonly gama: string;
  readonly linha_comercial?: string; readonly titular: string; readonly estatuto_regulamentar: string;
  readonly funcao_agronomica?: RawBiostasiaProduct['funcao_agronomica'];
  readonly tipo_formulacao: string; readonly categoria_fitossanitaria: string; readonly autorizado_drone_uav: boolean;
  readonly substancia_nome: string; readonly concentracao: number; readonly unidade_concentracao: string;
  readonly tags_enriquecimento: readonly string[];
  readonly finalidades: readonly RawBioprotecaoFinalidade[];
}

const ESTATUTO_POR_FUNCAO: Readonly<Record<RawBiostasiaProduct['funcao_agronomica'], string>> = {
  'Bioestimulação & Nutrição': 'Bioestimulante CE / Nutrição Vegetal (Não-SIFITO)',
  'Bioproteção & Defesas': 'Bioproteção & Defesas Vegetais (Não-SIFITO)',
  'Substâncias de Base': 'Substância de Base Reg. (UE) 462/2014 (Não-SIFITO)',
  'Condicionadores de Calda': 'Condicionador de Calda / Adjuvante (Não-SIFITO)',
};

const CULTURA_EPPO: Readonly<Record<string, string>> = {
  Videira: 'VITVI', Oliveira: 'OLEEU', Tomateiro: 'SOLLC', Morangueiro: 'FRAGAN', Macieira: 'MALDO',
  Pessegueiro: 'PRNPS', Hortícolas: 'NNNHV', Milho: 'ZEAMX', Trigo: 'TRZAX', Batateira: 'SOLTU',
  Citrinos: 'CIDSS', Relvados: 'NNNGR', Cereais: 'NNNCE', Girassol: 'HELGA', Palmeiras: 'PHODC', Ornamentais: 'NNNOR',
};

function resolveEppoInimigo(alvo: string, funcao: RawBiostasiaProduct['funcao_agronomica']): string {
  const n = alvo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/mildio/.test(n)) return 'PLASVI';
  if (/oidio/.test(n)) return 'UNCINE';
  if (/botrytis|podridao cinzenta/.test(n)) return 'BOTRCI';
  if (/afideo|piolho/.test(n)) return 'MYZUPE';
  if (/mosca-branca/.test(n)) return 'BEMITA';
  if (/tripes/.test(n)) return 'FRANOC';
  if (/nematod/.test(n)) return 'MELGIN';
  if (/traca-do-tomateiro/.test(n)) return 'TUTAAU';
  if (/infestant|ervas/.test(n)) return 'CONYBO';
  if (/cochonilha/.test(n)) return 'PLANCI';
  if (/escaravelho-vermelho/.test(n)) return 'RHYPFE';
  if (/lagarta-da-palmeira/.test(n)) return 'PAYSAR';
  return funcao === 'Condicionadores de Calda' ? 'CONDCAL' : funcao === 'Bioestimulação & Nutrição' ? 'STRESSAB' : 'BIOPROT';
}

function parseDoseRange(doseStr: string): { doseMin: number; doseMax: number; unidadeGa: string } {
  const m = /(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)\s*(.+)$/.exec(doseStr.trim());
  if (!m) return { doseMin: 1.5, doseMax: 2.5, unidadeGa: 'L/ha' };
  return { doseMin: Number(m[1].replace(',', '.')), doseMax: Number(m[2].replace(',', '.')), unidadeGa: m[3].trim() };
}

function resolveGama(nome: string): string {
  if (/^BioGrowth/i.test(nome)) return 'BioGrowth';
  if (/^Biofertilizante/i.test(nome)) return 'Biofertilizantes';
  if (/^Biostamax/i.test(nome)) return 'Biostamax';
  if (/^BProtect/i.test(nome)) return 'BProtect';
  if (/^BioNinja/i.test(nome)) return 'BioNinja';
  if (/^Palm Control/i.test(nome)) return 'Palm Control';
  if (/^Growth & Protect/i.test(nome)) return 'Growth & Protect';
  return nome;
}

export function convertRawBiostasiaToEntrada(raw: RawBiostasiaProduct): RawBioprotecaoEntrada {
  const formSigla = raw.formulacao.split(/[—-]/)[0].trim().toUpperCase() || 'SL';
  const isSolido = formSigla === 'WG' || formSigla === 'WP' || formSigla === 'SG';
  const tags = Array.from(new Set([...raw.tags_enriquecimento, 'Compatível Drone UAV']));
  const finalidades: RawBioprotecaoFinalidade[] = [];

  for (const fg of raw.finalidades_genericas) {
    const { doseMin, doseMax, unidadeGa } = parseDoseRange(fg.dose);
    const alvos = fg.inimigos_ou_alvos.join(' · ');
    for (const cult of fg.culturas) {
      finalidades.push({
        eppo_cultura: CULTURA_EPPO[cult] ?? 'NNNNN',
        nome_cultura_pt: cult,
        eppo_inimigo: resolveEppoInimigo(alvos, raw.funcao_agronomica),
        nome_inimigo_pt: alvos,
        dose_min: doseMin,
        dose_max: doseMax,
        unidade_ga: unidadeGa,
        volume_calda_min: 20,
        volume_calda_max: 500,
        bbch: raw.funcao_agronomica === 'Condicionadores de Calda' ? 'Todas as fases' : 'BBCH 13-85',
        condicoes: `${raw.composicao}. Compatível com aplicação terrestre e UAV.`,
      });
    }
  }

  return {
    id: raw.id, nome_comercial: raw.nome_comercial, marca: 'Biostasia', gama: resolveGama(raw.nome_comercial),
    linha_comercial: raw.linha_comercial, titular: raw.detentora, funcao_agronomica: raw.funcao_agronomica,
    estatuto_regulamentar: ESTATUTO_POR_FUNCAO[raw.funcao_agronomica], tipo_formulacao: formSigla,
    categoria_fitossanitaria: raw.funcao_agronomica, autorizado_drone_uav: true,
    substancia_nome: raw.composicao, concentracao: isSolido ? 100 : 200, unidade_concentracao: isSolido ? 'g/kg' : 'g/L',
    tags_enriquecimento: tags, finalidades,
  };
}

export const BIOSTASIA_PROFISSIONAL_DATA: readonly RawBioprotecaoEntrada[] = BIOSTASIA_RAW_CATALOG.map(convertRawBiostasiaToEntrada);

export const ASCENZA_BLEXIA_NAO_SIFITO: readonly RawBioprotecaoEntrada[] = [
  {
    id: 'BLEXIA-CARPET', nome_comercial: 'Carpet', marca: 'Ascenza', gama: 'Linha Blexia',
    linha_comercial: 'Linha Blexia · Ascenza', titular: 'ASCENZA', funcao_agronomica: 'Substâncias de Base',
    estatuto_regulamentar: 'Protetor Físico / Substância Mineral (Não-SIFITO)', tipo_formulacao: 'WP',
    categoria_fitossanitaria: 'Bioproteção & Bioestimulação', autorizado_drone_uav: true,
    substancia_nome: 'Caulino calcinado micronizado', concentracao: 950, unidade_concentracao: 'g/kg',
    tags_enriquecimento: ['Linha Blexia · Ascenza', 'Modo de Produção Biológico', 'Compatível Drone UAV'],
    finalidades: [{ eppo_cultura: 'OLEEU', nome_cultura_pt: 'Oliveira', eppo_inimigo: 'DACUOL', nome_inimigo_pt: 'Mosca-da-azeitona e escaldão solar', dose_min: 20.0, dose_max: 30.0, unidade_ga: 'kg/ha', volume_calda_min: 30, volume_calda_max: 800, bbch: 'BBCH 71-81', condicoes: 'Forma película protetora branca reduzindo stresse térmico e postura.' }],
  },
  {
    id: 'BLEXIA-EQUISET', nome_comercial: 'Equiset', marca: 'Ascenza', gama: 'Linha Blexia',
    linha_comercial: 'Linha Blexia · Ascenza', titular: 'ASCENZA', funcao_agronomica: 'Substâncias de Base',
    estatuto_regulamentar: 'Substância de Base Reg. (UE) 462/2014 (Não-SIFITO)', tipo_formulacao: 'SL',
    categoria_fitossanitaria: 'Bioproteção & Bioestimulação', autorizado_drone_uav: true,
    substancia_nome: 'Extrato aquoso de Equisetum arvense L. (cavalinha)', concentracao: 200, unidade_concentracao: 'g/L',
    tags_enriquecimento: ['Linha Blexia · Ascenza', 'Modo de Produção Biológico', 'Compatível Drone UAV'],
    finalidades: [{ eppo_cultura: 'VITVI', nome_cultura_pt: 'Videira', eppo_inimigo: 'PLASVI', nome_inimigo_pt: 'Míldio e oídio (estimulação preventiva)', dose_min: 2.0, dose_max: 4.0, unidade_ga: 'L/ha', volume_calda_min: 20, volume_calda_max: 600, bbch: 'BBCH 13-77', condicoes: 'Substância de base preventiva autorizada em modo biológico.' }],
  },
  {
    id: 'BLEXIA-PREVATECT', nome_comercial: 'Prevatect', marca: 'Ascenza', gama: 'Linha Blexia',
    linha_comercial: 'Linha Blexia · Ascenza', titular: 'ASCENZA', funcao_agronomica: 'Bioproteção & Defesas',
    estatuto_regulamentar: 'Substância de Base / Bioproteção (Não-SIFITO)', tipo_formulacao: 'SL',
    categoria_fitossanitaria: 'Bioproteção & Bioestimulação', autorizado_drone_uav: true,
    substancia_nome: 'Quitosano e complexo orgânico indutor de defesas', concentracao: 30, unidade_concentracao: 'g/L',
    tags_enriquecimento: ['Linha Blexia · Ascenza', 'Proteção Integrada', 'Compatível Drone UAV'],
    finalidades: [{ eppo_cultura: 'FRAGAN', nome_cultura_pt: 'Morangueiro', eppo_inimigo: 'BOTRCI', nome_inimigo_pt: 'Podridão cinzenta (prevenção)', dose_min: 2.0, dose_max: 3.0, unidade_ga: 'L/ha', volume_calda_min: 25, volume_calda_max: 500, bbch: 'BBCH 55-87', condicoes: 'Aplicação foliar preventiva com zero intervalo de segurança.' }],
  },
  {
    id: 'BLEXIA-VALESCO', nome_comercial: 'Valesco', marca: 'Ascenza', gama: 'Linha Blexia',
    linha_comercial: 'Linha Blexia · Ascenza', titular: 'ASCENZA', funcao_agronomica: 'Bioestimulação & Nutrição',
    estatuto_regulamentar: 'Bioestimulante & Protetor Fisiológico (Não-SIFITO)', tipo_formulacao: 'SL',
    categoria_fitossanitaria: 'Bioproteção & Bioestimulação', autorizado_drone_uav: true,
    substancia_nome: 'Extratos vegetais fermentados e micronutrientes complexados', concentracao: 210, unidade_concentracao: 'g/L',
    tags_enriquecimento: ['Linha Blexia · Ascenza', 'Proteção Integrada', 'Compatível Drone UAV'],
    finalidades: [{ eppo_cultura: 'VITVI', nome_cultura_pt: 'Videira', eppo_inimigo: 'STRESSAB', nome_inimigo_pt: 'Recuperação fisiológica pós-stresse', dose_min: 2.0, dose_max: 3.5, unidade_ga: 'L/ha', volume_calda_min: 20, volume_calda_max: 500, bbch: 'BBCH 15-83', condicoes: 'Compatível com programas de proteção integrada.' }],
  },
];

export const BIOSTASIA_NAO_PROFISSIONAL_DATA: readonly RawBioprotecaoEntrada[] = [
  {
    id: 'UNP-BIO-REPELL', nome_comercial: 'Repell', marca: 'Biostasia', gama: 'Repell',
    linha_comercial: 'Uso Doméstico & Urbano · Biostasia', titular: 'BIOSTASIA',
    estatuto_regulamentar: 'Repelente Urbano / Uso Não Profissional (Não-SIFITO)', tipo_formulacao: 'AL',
    categoria_fitossanitaria: 'Repelente (Uso Não Profissional)', autorizado_drone_uav: false,
    substancia_nome: 'Óleos essenciais aromáticos e extratos repelentes naturais', concentracao: 50, unidade_concentracao: 'g/L',
    tags_enriquecimento: ['Uso Não Profissional'],
    finalidades: [{ eppo_cultura: 'NNNNN', nome_cultura_pt: 'Jardins e Áreas Urbanas', eppo_inimigo: 'INSECTUR', nome_inimigo_pt: 'Repelência de insetos e animais em zonas exteriores', dose_min: 1.0, dose_max: 2.0, unidade_ga: 'L/100 m²', volume_calda_min: 50, volume_calda_max: 100, bbch: 'Uso contínuo', condicoes: 'Pronto a aplicar em perímetros domésticos e jardins.' }],
  },
  {
    id: 'UNP-BIO-LANDCONTROL', nome_comercial: 'Land Control', marca: 'Biostasia', gama: 'Land Control',
    linha_comercial: 'Uso Doméstico & Urbano · Biostasia', titular: 'BIOSTASIA',
    estatuto_regulamentar: 'Controlo Urbano / Uso Não Profissional (Não-SIFITO)', tipo_formulacao: 'AL',
    categoria_fitossanitaria: 'Repelente (Uso Não Profissional)', autorizado_drone_uav: false,
    substancia_nome: 'Extratos vegetais naturais e óleos essenciais de barreira', concentracao: 60, unidade_concentracao: 'g/L',
    tags_enriquecimento: ['Uso Não Profissional'],
    finalidades: [{ eppo_cultura: 'NNNNN', nome_cultura_pt: 'Jardins, Relvados e Espaços Exteriores', eppo_inimigo: 'VERTEBUR', nome_inimigo_pt: 'Afastamento de fauna urbana indesejada', dose_min: 1.0, dose_max: 2.5, unidade_ga: 'L/100 m²', volume_calda_min: 50, volume_calda_max: 100, bbch: 'Uso contínuo', condicoes: 'Aplicação localizada não profissional em zonas exteriores.' }],
  },
];
