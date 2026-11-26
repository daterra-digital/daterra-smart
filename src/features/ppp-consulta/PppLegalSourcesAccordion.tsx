import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Database } from 'lucide-react';

interface PppLegalSourcesAccordionProps {
  readonly dataRecolha: string;
}

export const PppLegalSourcesAccordion: React.FC<PppLegalSourcesAccordionProps> = ({ dataRecolha }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="rounded-2xl border border-amber-300 bg-amber-50/70 text-xs text-amber-950">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left font-bold cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" strokeWidth={1.75} />
          <span>Salvaguarda Legal &amp; Fontes de Dados</span>
          <span className="hidden sm:inline font-normal text-amber-900/80">· Consulta obrigatória do rótulo autorizado ({dataRecolha})</span>
        </span>
        {isOpen ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
      </button>

      {isOpen && (
        <div className="space-y-2.5 border-t border-amber-200 px-4 py-3 leading-relaxed">
          <p>
            <strong>Salvaguarda Legal Permanente:</strong> Ferramenta auxiliar de apoio técnico. A consulta do Rótulo Autorizado e das publicações regulamentares de cada Estado-Membro é obrigatória antes de qualquer preparação ou aplicação, prevalecendo integralmente sobre estes dados com isenção de responsabilidade da DATERRA Smart.
          </p>
          <div className="flex flex-col gap-1 rounded-xl border border-amber-200/80 bg-white/80 p-3 text-[11px] text-slate-700">
            <p className="flex items-center gap-1.5 font-bold text-[#114037]">
              <Database className="h-3.5 w-3.5 text-[#1D734B]" strokeWidth={1.75} />
              Fontes Regulamentares, Científicas &amp; Auxiliares
            </p>
            <p><strong>Regulamentares Primárias:</strong> SIFITO / DGAV (Portugal) · EU Pesticides DG SANTE v3.0 (CC-BY 4.0) · EPPO Global Database v2 · Diretiva 2009/128/CE · DL n.º 91/2016.</p>
            <p><strong>Científicas:</strong> EFSA OpenFoodTox (Zenodo 8120114) · AERU / PPDB (University of Hertfordshire) · PubChem PUG-REST.</p>
            <p><strong>Referência Auxiliar Complementar:</strong> AgroManual (subordinada ao SIFITO/DGAV — exclusivamente distintivos de uso e MPB).</p>
            <p className="text-slate-500">Data de recolha e sincronização: <strong>{dataRecolha}</strong></p>
          </div>
        </div>
      )}
    </section>
  );
};
