import React from 'react';
import { Info } from 'lucide-react';
import type { GuiaTopicId } from './ppp-guia-topics';

interface PppInfoCardWrapperProps {
  readonly title: string;
  readonly summary: string;
  readonly topicId: GuiaTopicId;
  readonly onOpenGuia: (topicId: GuiaTopicId) => void;
  readonly icon?: React.ReactNode;
  readonly badge?: React.ReactNode;
  readonly children: React.ReactNode;
}

export const PppInfoCardWrapper: React.FC<PppInfoCardWrapperProps> = ({
  title,
  summary,
  topicId,
  onOpenGuia,
  icon,
  badge,
  children,
}) => {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#114037]">
              {icon}
              <span>{title}</span>
            </h3>
            {badge}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{summary}</p>
        </div>

        <button
          type="button"
          onClick={() => onOpenGuia(topicId)}
          aria-label={`Explicação técnica: ${title}`}
          title="Ver explicação no Guia Técnico"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[#1D734B] transition hover:border-[#1D734B] hover:bg-emerald-50"
        >
          <Info className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      <div className="mt-3">{children}</div>
    </section>
  );
};
