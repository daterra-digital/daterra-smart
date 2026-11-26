// src/features/settings/profile/UserProfileRegulatorySection.tsx
// Campos regulamentares opcionais do Perfil do Utilizador / Entidade (DGAV / ANAC) (<= 115 LOC)

import React from 'react';
import { ShieldCheck } from 'lucide-react';

export interface UserProfileRegulatoryData {
  cartaoAplicadorNumero: string;
  cedulaTecnicoResponsavel: string;
  registoOperadorUasAnac: string;
  certificadoPilotoRemotoAnac: string;
  autorizacaoOperadorAereoDgav: string;
}

export const EMPTY_USER_REGULATORY: UserProfileRegulatoryData = {
  cartaoAplicadorNumero: '',
  cedulaTecnicoResponsavel: '',
  registoOperadorUasAnac: '',
  certificadoPilotoRemotoAnac: '',
  autorizacaoOperadorAereoDgav: ''
};

export interface UserProfileRegulatorySectionProps {
  data: UserProfileRegulatoryData;
  disabled?: boolean;
  onChange: (patch: Partial<UserProfileRegulatoryData>) => void;
}

const INPUT_CLS =
  'w-full min-h-[48px] px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 outline-none focus:border-[#3CA64C] disabled:opacity-50 input-mono';

export const UserProfileRegulatorySection: React.FC<UserProfileRegulatorySectionProps> = ({
  data,
  disabled = false,
  onChange
}) => (
  <div className="bg-slate-50/90 p-4 rounded-2xl border border-slate-200 space-y-3">
    <div className="flex items-center gap-2">
      <ShieldCheck className="w-4 h-4 text-[#1D734B] shrink-0" />
      <h3 className="text-[11px] font-black uppercase tracking-wider text-[#1D734B]">
        Credenciais Regulamentares (DGAV / ANAC — Opcional)
      </h3>
    </div>
    <p className="text-[11px] text-slate-600 font-medium">
      Preenchimento opcional para emissão automática em relatórios oficiais de calibração, inspeção CIPP e operação aérea UAV.
    </p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <label className="block space-y-1">
        <span className="text-xs font-bold text-slate-700 block">N.º Cartão de Aplicador (DGAV)</span>
        <input
          type="text"
          value={data.cartaoAplicadorNumero}
          onChange={(e) => onChange({ cartaoAplicadorNumero: e.target.value })}
          disabled={disabled}
          placeholder="Ex: AP-2026-000123"
          className={INPUT_CLS}
        />
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-bold text-slate-700 block">Cédula de Técnico Responsável</span>
        <input
          type="text"
          value={data.cedulaTecnicoResponsavel}
          onChange={(e) => onChange({ cedulaTecnicoResponsavel: e.target.value })}
          disabled={disabled}
          placeholder="Ex: TR-12345"
          className={INPUT_CLS}
        />
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-bold text-slate-700 block">Registo Operador UAS (ANAC)</span>
        <input
          type="text"
          value={data.registoOperadorUasAnac}
          onChange={(e) => onChange({ registoOperadorUasAnac: e.target.value })}
          disabled={disabled}
          placeholder="Ex: PRT-OP-1234567890"
          className={INPUT_CLS}
        />
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-bold text-slate-700 block">Certificado Piloto Remoto (ANAC · Cat. Específica)</span>
        <input
          type="text"
          value={data.certificadoPilotoRemotoAnac}
          onChange={(e) => onChange({ certificadoPilotoRemotoAnac: e.target.value })}
          disabled={disabled}
          placeholder="Ex: PRT-RP-SPEC-001"
          className={INPUT_CLS}
        />
      </label>
    </div>
    <label className="block space-y-1">
      <span className="text-xs font-bold text-slate-700 block">Autorização Operador Aéreo (DGAV)</span>
      <input
        type="text"
        value={data.autorizacaoOperadorAereoDgav}
        onChange={(e) => onChange({ autorizacaoOperadorAereoDgav: e.target.value })}
        disabled={disabled}
        placeholder="Ex: DGAV-AER-2026/014"
        className={INPUT_CLS}
      />
    </label>
  </div>
);
