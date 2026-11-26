import { useEffect, useState } from 'react';
import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import type { PppCalcToolId } from './ppp-calculos.helper.ts';
import {
  carregarDistribuidoresCatalogo,
  DISTRIBUIDOR_FALLBACK_LIST,
  extrairCodigoPostalMorada,
  resolverEmpresaDistribuidora,
  type EmpresaDistribuidora,
} from './ppp-distribuidores.helper.ts';
import type { FunnelEntryMode } from './ppp-funnel-search.helper.ts';

export interface DistribuidorModalContext {
  readonly isOpen: boolean;
  readonly empresaDistribuidora: string;
  readonly morada: string;
  readonly codigoPostal: string;
  readonly telefone: string;
  readonly email: string;
  readonly website: string;
  readonly empresaDetentora: string;
  readonly produtoApv: string;
}

export interface CalcSheetState {
  readonly isOpen: boolean;
  readonly tool: PppCalcToolId;
}

export function usePppFunnelState() {
  const [entryMode, setEntryMode] = useState<FunnelEntryMode>('produto');
  const [activeDirectoryMode, setActiveDirectoryMode] = useState<FunnelEntryMode | null>(null);
  const [quickFilterPill, setQuickFilterPill] = useState<string>('Todos');
  const [distribuidores, setDistribuidores] = useState<readonly EmpresaDistribuidora[]>(DISTRIBUIDOR_FALLBACK_LIST);
  const [calcSheet, setCalcSheet] = useState<CalcSheetState>({ isOpen: false, tool: 'ajuste-eppo' });
  const [distModal, setDistModal] = useState<DistribuidorModalContext>({
    isOpen: false,
    empresaDistribuidora: '',
    morada: '',
    codigoPostal: '',
    telefone: '',
    email: '',
    website: '',
    empresaDetentora: '',
    produtoApv: '',
  });

  useEffect(() => {
    let active = true;
    carregarDistribuidoresCatalogo().then((lista) => {
      if (active && lista.length > 0) setDistribuidores(lista);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const resolverDistribuidoraProduto = (produto: DimensaoIdentidadeProduto | null | undefined) =>
    resolverEmpresaDistribuidora(produto?.titular, distribuidores);

  const openDirectoryMode = (mode: FunnelEntryMode) => {
    setEntryMode(mode);
    setActiveDirectoryMode(mode);
    setQuickFilterPill('Todos');
  };

  const resetFunnelUi = () => {
    setActiveDirectoryMode(null);
    setQuickFilterPill('Todos');
    setCalcSheet((prev) => ({ ...prev, isOpen: false }));
    setDistModal((prev) => ({ ...prev, isOpen: false }));
  };

  const abrirCalcSheet = (tool: PppCalcToolId) => setCalcSheet({ isOpen: true, tool });
  const fecharCalcSheet = () => setCalcSheet((prev) => ({ ...prev, isOpen: false }));

  const abrirDistribuidorModal = (produto?: DimensaoIdentidadeProduto | null) => {
    const res = resolverEmpresaDistribuidora(produto?.titular, distribuidores);
    const morada = res.distribuidora?.morada ?? '';
    setDistModal({
      isOpen: true,
      empresaDistribuidora: res.distribuidora?.nome_comercial ?? '',
      morada,
      codigoPostal: extrairCodigoPostalMorada(morada),
      telefone: res.distribuidora?.telefone ?? '',
      email: res.distribuidora?.email ?? '',
      website: res.distribuidora?.website ?? '',
      empresaDetentora: res.detentoraAutorizacao,
      produtoApv: produto ? `${produto.nome_comercial} (${produto.apv_acm})` : '',
    });
  };

  const fecharDistribuidorModal = () => setDistModal((prev) => ({ ...prev, isOpen: false }));

  return {
    entryMode,
    setEntryMode,
    activeDirectoryMode,
    setActiveDirectoryMode,
    quickFilterPill,
    setQuickFilterPill,
    openDirectoryMode,
    resetFunnelUi,
    distribuidores,
    resolverDistribuidoraProduto,
    calcSheet,
    abrirCalcSheet,
    fecharCalcSheet,
    distModal,
    abrirDistribuidorModal,
    fecharDistribuidorModal,
  };
}
