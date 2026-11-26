import React from 'react';
import { Building2, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import type { DimensaoIdentidadeProduto } from '../../lib/models/identidade-core.schema.ts';
import { sanitizeWebsiteUrl, type ResolucaoDistribuidora } from './ppp-distribuidores.helper';

interface PppDistribuidorCardProps {
  readonly produto: DimensaoIdentidadeProduto;
  readonly resolucao: ResolucaoDistribuidora;
  readonly onRequestUpdate: () => void;
}

export const PppDistribuidorCard: React.FC<PppDistribuidorCardProps> = ({
  resolucao,
  onRequestUpdate,
}) => {
  const { distribuidora, detentoraAutorizacao } = resolucao;
  const safeSite = sanitizeWebsiteUrl(distribuidora?.website);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D734B]">
            Comercialização em Portugal &amp; Titularidade DGAV
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Building2 className="h-4 w-4 text-[#114037]" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-[#114037]">
              {distribuidora ? `Empresa Distribuidora: ${distribuidora.nome_comercial}` : 'Empresa Distribuidora: Não associada no catálogo'}
            </h3>
            {safeSite && (
              <a
                href={safeSite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-[#114037] hover:bg-emerald-100"
              >
                Website <ExternalLink className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
              </a>
            )}
          </div>
          <p className="text-xs text-slate-700">
            <strong>Empresa Detentora da Autorização:</strong> {detentoraAutorizacao}
          </p>
        </div>

        <button
          type="button"
          onClick={onRequestUpdate}
          className="self-start text-left text-[11px] font-semibold text-emerald-800 underline hover:text-[#114037] cursor-pointer"
        >
          A informação não está correta? Atualize aqui
        </button>
      </div>

      {distribuidora && (
        <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-3">
          <p className="flex items-start gap-1.5">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1D734B]" strokeWidth={1.75} aria-hidden="true" />
            <span>{distribuidora.morada}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5 shrink-0 text-[#1D734B]" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-mono">{distribuidora.telefone}</span>
          </p>
          <p className="flex items-center gap-1.5 truncate">
            <Mail className="h-3.5 w-3.5 shrink-0 text-[#1D734B]" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate">{distribuidora.email}</span>
          </p>
          <p className="sm:col-span-3 text-[11px] text-slate-600">{distribuidora.descricao_tecnica}</p>
        </div>
      )}
    </section>
  );
};
