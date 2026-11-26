// src/components/gating/FeatureGateBadge.tsx
// Componente leve de sinalização de plano (Solar Light Mode estrito, PT-PT, <= 120 LOC)

import React from 'react';
import { Lock } from 'lucide-react';
import {
  SAAS_PLAN_LABELS,
  getRequiredPlanForFeature,
  type SaasFeatureKey,
  type SaasPlan
} from '../../config/saas-gating.config';

export interface FeatureGateBadgeProps {
  /** Plano mínimo necessário (opcional se `feature` for fornecido). */
  requiredPlan?: SaasPlan;
  /** Chave de funcionalidade para inferência automática do plano mínimo. */
  feature?: SaasFeatureKey;
  /** Quando `false` e com `children`, renderiza o conteúdo desbloqueado sem alteração. */
  locked?: boolean;
  /** Texto auxiliar acessível (ex.: "Exportar Relatório PDF"). */
  label?: string;
  /** Callback opcional ao tocar na ação bloqueada. */
  onLockedClick?: () => void;
  className?: string;
  children?: React.ReactNode;
}

const PLAN_BADGE_STYLES: Readonly<Record<SaasPlan, string>> = {
  free: 'bg-[#F2F2F2] text-slate-700 border-slate-300',
  starter: 'bg-emerald-50 text-[#114037] border-[#3CA64C]',
  pro: 'bg-[#114037] text-white border-[#1D734B]',
  ultra: 'bg-[#1D734B] text-white border-[#114037]',
  enterprise: 'bg-amber-100 text-amber-950 border-amber-400'
};

export const FeatureGateBadge: React.FC<FeatureGateBadgeProps> = ({
  requiredPlan,
  feature,
  locked = true,
  label,
  onLockedClick,
  className = '',
  children
}) => {
  const targetPlan: SaasPlan =
    requiredPlan ?? (feature ? getRequiredPlanForFeature(feature) : 'pro');
  const planLabel = SAAS_PLAN_LABELS[targetPlan];

  if (!locked && children !== undefined) {
    return <>{children}</>;
  }

  const badgePill = (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold tracking-wide whitespace-nowrap ${PLAN_BADGE_STYLES[targetPlan]}`}
      aria-label={label ? `${label} — Disponível no plano ${planLabel}` : `Plano ${planLabel}`}
    >
      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{planLabel}</span>
    </span>
  );

  if (children === undefined) {
    if (onLockedClick) {
      return (
        <button
          type="button"
          onClick={onLockedClick}
          className={`inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3CA64C] rounded-full ${className}`}
          title={`Funcionalidade disponível no plano ${planLabel}`}
        >
          {badgePill}
        </button>
      );
    }
    return <span className={`inline-flex items-center ${className}`}>{badgePill}</span>;
  }

  return (
    <div
      className={`relative inline-flex items-center gap-2 ${className}`}
      onClick={onLockedClick}
      role={onLockedClick ? 'button' : undefined}
      tabIndex={onLockedClick ? 0 : undefined}
      onKeyDown={
        onLockedClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onLockedClick();
              }
            }
          : undefined
      }
      title={`Disponível no plano ${planLabel}`}
    >
      <div className="pointer-events-none select-none opacity-60" aria-disabled="true">
        {children}
      </div>
      {badgePill}
    </div>
  );
};
