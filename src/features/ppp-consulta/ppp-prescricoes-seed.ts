import type { EstadoSifito } from '../../lib/models/identidade-core.schema.ts';
import type { DefinicaoEpi } from '../../lib/models/prescricao-nacional.schema.ts';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData';

export interface PrescricaoFitofarmaceuticaSeed {
  readonly estado_membro: 'PT' | 'ES';
  readonly apv_acm: string;
  readonly estado_sifito?: EstadoSifito;
  readonly tabela_sifito_origem?: string;
  readonly funcao?: string;
  readonly eppo_cultura: string;
  readonly eppo_inimigo: string;
  readonly nome_cultura_pt?: string;
  readonly nome_cultura_sci?: string;
  readonly nome_inimigo_pt?: string;
  readonly nome_inimigo_sci?: string;
  readonly situacao_particular?: string;
  readonly ambiente_cultivo?: string;
  readonly uso_menor?: string;
  readonly um_no_rotulo?: string;
  readonly requerente_um?: string;
  readonly tipo_utilizacao?: string;
  readonly epoca_fenologica?: string;
  readonly tecnica_equipamento?: string;
  readonly condicoes_especificas?: string;
  readonly autorizacao_finalidade?: string;
  readonly validade_finalidade?: string;
  readonly limite_comercializacao_finalidade?: string;
  readonly limite_utilizacao_finalidade?: string;
  readonly dose_solo_ga_min: number;
  readonly dose_solo_ga_max: number;
  readonly unidade_ga: string;
  readonly concentracao_min: number | null;
  readonly concentracao_max: number | null;
  readonly unidade_concentracao: string;
  readonly dose_eppo_lwa: string;
  readonly dose_eppo_trv: string;
  readonly nota_validade_pais_3d: string;
  readonly volume_calda_min_l_ha: number;
  readonly volume_calda_max_l_ha: number;
  readonly unidade_volume_calda?: string;
  readonly modo_preparacao_calda: string;
  readonly modo_utilizacao_aplicacao: string;
  readonly precaucoes_biologicas_mistura: string;
  readonly max_aplicacoes: number;
  readonly intervalo_minimo_dias: number;
  readonly estadios_bbch: string;
  readonly intervalo_seguranca_dias: number;
  readonly intervalo_reentrada_horas: number;
  readonly zona_tampao_spe3_metros: number;
  readonly restricao_abelhas_spe8: string;
  readonly codigos_epi: readonly string[];
  readonly fonte_recolha: string;
  readonly data_recolha: string;
}

export const EPPO_CULTURAS_SUPORTADAS: CatalogSelectOption[] = [];
export const EPPO_INIMIGOS_SUPORTADOS: CatalogSelectOption[] = [];
export const PRESCRICOES_FITOFARMACEUTICAS_SEED: readonly PrescricaoFitofarmaceuticaSeed[] = [];

export const ESTADOS_MEMBROS_SUPORTADOS: CatalogSelectOption[] = [
  { id: 'PT', label: 'Portugal (PT · DGAV)', code: 'PT' },
  { id: 'ES', label: 'Espanha (ES · MAPA)', code: 'ES' },
];

export const SDRT_BICOS_OPTIONS: CatalogSelectOption[] = [
  { id: '0', label: 'Bico Padrão (0% redução)', code: '0%' },
  { id: '50', label: 'Bico SDRT 50% (Indução Ar)', code: '50%' },
  { id: '75', label: 'Bico SDRT 75% (Anti-deriva)', code: '75%' },
  { id: '90', label: 'Bico SDRT 90% (Máxima redução)', code: '90%' },
];

export const DEFINICOES_EPI_SEED: readonly DefinicaoEpi[] = [
  { codigo_epi: 'EPI-LU-01', nome_curto: 'Luvas nitrilo EN 374', fase_operacional: 'PREPARACAO', descricao_detalhada: 'Obrigatórias durante a pesagem, abertura e mistura no depósito.' },
  { codigo_epi: 'EPI-FA-02', nome_curto: 'Fato proteção Tipo 4/6', fase_operacional: 'APLICACAO', descricao_detalhada: 'Vestuário impermeável a salpicos durante a pulverização em culturas altas.' },
  { codigo_epi: 'EPI-OC-03', nome_curto: 'Óculos / Viseira EN 166', fase_operacional: 'LIMPEZA', descricao_detalhada: 'Proteção ocular contra projeções na lavagem de filtros, bicos e depósito.' },
  { codigo_epi: 'EPI-RE-04', nome_curto: 'Manga comprida + luvas', fase_operacional: 'REENTRADA', descricao_detalhada: 'Usar na reentrada antecipada em parcela tratada antes do termo do IR.' },
];
