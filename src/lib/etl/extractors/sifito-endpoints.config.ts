import type { EstadoSifito } from '../../models/identidade-core.schema.ts';

export interface SifitoTabelaEndpoint {
  readonly tipo: 'PRODUTOS' | 'USOS';
  readonly estado_sifito: EstadoSifito;
  readonly tabela_origem: string;
  readonly url: string;
  readonly maxPages: number;
  readonly pageSize: number;
}

const BASE = 'https://sifito.dgav.pt/tools';

export const SIFITO_PRODUTOS_ENDPOINTS: readonly SifitoTabelaEndpoint[] = [
  { tipo: 'PRODUTOS', estado_sifito: 'EM_VIGOR', tabela_origem: 'SIFITO · Produtos em Vigor', url: `${BASE}/divulgacaoprodutos_read`, maxPages: 4, pageSize: 1000 },
  { tipo: 'PRODUTOS', estado_sifito: 'CANCELADA_VENDA_PERMITIDA', tabela_origem: 'SIFITO · Produtos Cancelados (Venda Permitida)', url: `${BASE}/divulgacaoprodutoscanceladosvendapermitida_read`, maxPages: 1, pageSize: 500 },
  { tipo: 'PRODUTOS', estado_sifito: 'CANCELADA_USO_PERMITIDO', tabela_origem: 'SIFITO · Produtos Cancelados (Só Uso Permitido)', url: `${BASE}/divulgacaoprodutoscanceladosvendainterditautilizacaopermitida_read`, maxPages: 1, pageSize: 500 },
  { tipo: 'PRODUTOS', estado_sifito: 'CANCELADA_INTERDITA', tabela_origem: 'SIFITO · Produtos Interditos', url: `${BASE}/divulgacaoprodutoscanceladosvendautilizacaointerdita_read`, maxPages: 2, pageSize: 1000 },
];

export const SIFITO_USOS_ENDPOINTS: readonly SifitoTabelaEndpoint[] = [
  { tipo: 'USOS', estado_sifito: 'EM_VIGOR', tabela_origem: 'SIFITO · Finalidades em Vigor', url: `${BASE}/divulgacaousos_read`, maxPages: 42, pageSize: 2000 },
  { tipo: 'USOS', estado_sifito: 'CANCELADA_VENDA_PERMITIDA', tabela_origem: 'SIFITO · Finalidades Canceladas (Venda Permitida)', url: `${BASE}/divulgacaousoscanceladosvendapermitida_read`, maxPages: 3, pageSize: 2000 },
  { tipo: 'USOS', estado_sifito: 'CANCELADA_USO_PERMITIDO', tabela_origem: 'SIFITO · Finalidades Canceladas (Só Uso Permitido)', url: `${BASE}/divulgacaousoscanceladosvendainterditautilizacaopermitida_read`, maxPages: 4, pageSize: 2000 },
  { tipo: 'USOS', estado_sifito: 'CANCELADA_INTERDITA', tabela_origem: 'SIFITO · Finalidades Interditas', url: `${BASE}/divulgacaousoscanceladosvendautilizacaointerdita_read`, maxPages: 30, pageSize: 2000 },
];
