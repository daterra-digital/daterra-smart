import React, { useEffect, useState } from 'react';
import { Building2, CheckCircle2, X } from 'lucide-react';
import { registarAtualizacaoDistribuidorOffline } from './ppp-distribuidores.helper';

interface PppDistribuidorModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly initialDistribuidora: string;
  readonly initialMorada?: string;
  readonly initialCodigoPostal?: string;
  readonly initialTelefone?: string;
  readonly initialEmail?: string;
  readonly initialWebsite: string;
  readonly initialDetentora: string;
  readonly initialProdutoApv: string;
}

export const PppDistribuidorModal: React.FC<PppDistribuidorModalProps> = ({
  isOpen, onClose, initialDistribuidora, initialMorada = '', initialCodigoPostal = '', initialTelefone = '', initialEmail = '', initialWebsite, initialDetentora, initialProdutoApv,
}) => {
  const [empresaDistribuidora, setEmpresaDistribuidora] = useState(initialDistribuidora);
  const [morada, setMorada] = useState(initialMorada);
  const [codigoPostal, setCodigoPostal] = useState(initialCodigoPostal);
  const [telefone, setTelefone] = useState(initialTelefone);
  const [email, setEmail] = useState(initialEmail);
  const [website, setWebsite] = useState(initialWebsite);
  const [detalheAtualizacao, setDetalheAtualizacao] = useState('');
  const [contactoOpcional, setContactoOpcional] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setEmpresaDistribuidora(initialDistribuidora);
    setMorada(initialMorada);
    setCodigoPostal(initialCodigoPostal);
    setTelefone(initialTelefone);
    setEmail(initialEmail);
    setWebsite(initialWebsite);
    setDetalheAtualizacao('');
    setContactoOpcional('');
    setConfirmMsg(null);
    setErrorMsg(null);
  }, [isOpen, initialDistribuidora, initialMorada, initialCodigoPostal, initialTelefone, initialEmail, initialWebsite]);

  if (!isOpen) return null;

  const hasFieldChange = empresaDistribuidora.trim() !== initialDistribuidora.trim() || morada.trim() !== initialMorada.trim() || codigoPostal.trim() !== initialCodigoPostal.trim() || telefone.trim() !== initialTelefone.trim() || email.trim() !== initialEmail.trim() || website.trim() !== initialWebsite.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasFieldChange && !detalheAtualizacao.trim()) {
      setErrorMsg('Altere pelo menos um campo da empresa distribuidora ou descreva o detalhe da atualização.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await registarAtualizacaoDistribuidorOffline({
        empresaDistribuidora: empresaDistribuidora.trim(), morada: morada.trim(), codigoPostal: codigoPostal.trim(),
        telefone: telefone.trim(), email: email.trim(), website: website.trim(),
        empresaDetentora: initialDetentora.trim(), produtoApv: initialProdutoApv.trim(),
        detalheAtualizacao: detalheAtualizacao.trim() || 'Correção direta dos campos da empresa distribuidora.',
        contactoOpcional: contactoOpcional.trim() || undefined,
        valoresAnteriores: { empresaDistribuidora: initialDistribuidora, morada: initialMorada, codigoPostal: initialCodigoPostal, telefone: initialTelefone, email: initialEmail, website: initialWebsite },
      });
      setConfirmMsg(
        res.channel === 'dexie-outbox'
          ? 'Atualização registada na fila offline (Outbox) para validação técnica pela DATERRA.'
          : 'Atualização guardada localmente para validação técnica pela DATERRA.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Atualizar informação da empresa distribuidora" className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs" onClick={onClose}>
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <header className="flex items-center justify-between bg-[#114037] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-[#3CA64C]" strokeWidth={1.75} />
            <div>
              <h3 className="text-sm font-extrabold">Atualizar Empresa Distribuidora</h3>
              <p className="text-[11px] text-emerald-100">Registo offline para validação técnica DATERRA</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar janela" className="touch-target rounded-full p-1.5 text-emerald-100 hover:bg-white/10 cursor-pointer">
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="space-y-3 overflow-y-auto p-5 text-xs">
          {confirmMsg ? (
            <div className="space-y-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-[#114037]">
              <p className="flex items-center gap-2 text-sm font-extrabold"><CheckCircle2 className="h-5 w-5 text-[#3CA64C]" strokeWidth={1.75} />Pedido Registado</p>
              <p className="leading-relaxed">{confirmMsg}</p>
              <button type="button" onClick={onClose} className="touch-target w-full rounded-xl bg-[#114037] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#1D734B] cursor-pointer">
                Fechar
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="font-bold text-slate-700">Nome da Empresa Distribuidora</span>
                  <input type="text" value={empresaDistribuidora} onChange={(e) => setEmpresaDistribuidora(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#114037] focus:outline-none" placeholder="Ex.: ASCENZA Agro, S.A." />
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="font-bold text-slate-700">Morada</span>
                  <input type="text" value={morada} onChange={(e) => setMorada(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#114037] focus:outline-none" placeholder="Ex.: Zona Industrial da Batalha, Lote 14" />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-slate-700">Código-Postal</span>
                  <input type="text" value={codigoPostal} onChange={(e) => setCodigoPostal(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#114037] focus:outline-none" placeholder="0000-000" />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-slate-700">Telefone</span>
                  <input type="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#114037] focus:outline-none" placeholder="+351 ..." />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-slate-700">Email</span>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#114037] focus:outline-none" placeholder="geral@empresa.pt" />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-slate-700">Website</span>
                  <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#114037] focus:outline-none" placeholder="https://..." />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 rounded-2xl border border-slate-200 bg-slate-50 p-2.5">
                <label className="block space-y-1">
                  <span className="font-bold text-slate-600">Detentora da Autorização (Leitura)</span>
                  <input type="text" readOnly value={initialDetentora} className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs text-slate-600" />
                </label>
                <label className="block space-y-1">
                  <span className="font-bold text-slate-600">Produto / N.º Autorização (Leitura)</span>
                  <input type="text" readOnly value={initialProdutoApv} className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs text-slate-600" />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="font-bold text-slate-700">Observações / Detalhe Adicional</span>
                <textarea rows={2} value={detalheAtualizacao} onChange={(e) => setDetalheAtualizacao(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#114037] focus:outline-none" placeholder="Notas adicionais sobre a alteração (opcional se alterou algum campo acima)..." />
              </label>

              <label className="block space-y-1">
                <span className="font-bold text-slate-700">Contacto Opcional (Email ou Telefone)</span>
                <input type="text" value={contactoOpcional} onChange={(e) => setContactoOpcional(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#114037] focus:outline-none" placeholder="Para retorno de validação técnica" />
              </label>

              {errorMsg && <p className="rounded-xl bg-red-50 px-3 py-2 font-semibold text-red-800">{errorMsg}</p>}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="touch-target rounded-xl border border-slate-300 bg-white px-4 py-2 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" disabled={submitting} className="touch-target rounded-xl bg-[#114037] px-5 py-2 font-bold text-white hover:bg-[#1D734B] disabled:opacity-50 cursor-pointer">
                  {submitting ? 'A guardar...' : 'Submeter Atualização'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
