import React from 'react';
import type { EstadoSifito } from '../../lib/models/identidade-core.schema.ts';
import { getEstadoVisualSemantica, type DgavEstadoContexto } from './ppp-estado-visual.helper';

interface PppEstadoBadgeProps {
  readonly estado?: EstadoSifito;
  readonly contexto?: DgavEstadoContexto;
  readonly className?: string;
}

export const PppEstadoBadge: React.FC<PppEstadoBadgeProps> = ({
  estado,
  contexto = 'PRODUTO',
  className = '',
}) => {
  const vis = getEstadoVisualSemantica(estado, contexto);

  return (
    <span className={`group relative inline-flex items-center ${className}`}>
      <span
        tabIndex={0}
        title={vis.tooltip}
        aria-label={`${vis.label}: ${vis.tooltip}`}
        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap cursor-help focus:outline-none focus:ring-2 focus:ring-[#114037]/40 ${vis.badgeClass}`}
      >
        {vis.label}
      </span>
      <span
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-1/2 z-50 mb-1.5 w-64 -translate-x-1/2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-medium leading-snug text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
      >
        {vis.tooltip}
      </span>
    </span>
  );
};
