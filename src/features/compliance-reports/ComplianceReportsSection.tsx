// src/features/compliance-reports/ComplianceReportsSection.tsx
// 5.º Separador "Relatórios & Conformidade" — Dropdown Única + Auto-Calibração + Acordeão Inline + PDFs Oficiais (<= 185 LOC)

import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, FileCheck2, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { db } from '../../db/db.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useSubscription } from '../../context/SubscriptionContext.tsx';
import { useSubscriptionGate } from '../../hooks/useSubscriptionGate.ts';
import { SAAS_PLAN_LABELS } from '../../config/saas-gating.config.ts';
import { downloadCompliancePdf } from '../../services/pdf/compliance-pdf.generator.ts';
import { SearchableRoundedDropdown } from '../perfis/components/SearchableRoundedDropdown.tsx';
import type { CatalogSelectOption } from '../perfis/data/cultureCatalogData.ts';
import {
  COMPLIANCE_FINALITY_LABELS, COMPLIANCE_SECTION_KEYS, COMPLIANCE_SECTION_LABELS, getDefaultSectionsForFinality, resolveMomentFromFinality,
  type ComplianceIdentityLock, type ComplianceReportFinality, type ComplianceReportRecord, type ComplianceSectionKey
} from './compliance-reports.types.ts';
import { canIssueOfficialReport, computeAnnualQuotaStatus, computeComplianceSha256, validateReportRevision } from './report-quota.service.ts';
import { findCalibrationsForEquipment, validateComplianceGaps } from './report-validator.service.ts';
import { saveInlineComplianceField } from './report-inline-save.service.ts';
import { buildCompliancePdfInput, restorePdfInputFromRecord } from './compliance-pdf-builder.helper.ts';
import { useComplianceReportsData } from './useComplianceReportsData.ts';
import { ComplianceMissingFieldsAccordion } from './ComplianceMissingFieldsAccordion.tsx';
import { ComplianceIssueConfirmModal, ComplianceRevisionModal } from './ComplianceReportModals.tsx';
import { ComplianceReportHistoryList } from './ComplianceReportHistoryList.tsx';
import { EfficiencyComparisonPdfCard } from './EfficiencyComparisonPdfCard.tsx';

const FINALITY_OPTS: CatalogSelectOption[] = (Object.keys(COMPLIANCE_FINALITY_LABELS) as ComplianceReportFinality[]).map((id) => ({ id, label: COMPLIANCE_FINALITY_LABELS[id] }));

export interface ComplianceReportsSectionProps {
  userId: string;
  notifySaved: (msg: string) => void;
  failValidation: (errors: Record<string, string>, msg: string) => void;
}

export const ComplianceReportsSection: React.FC<ComplianceReportsSectionProps> = ({ userId, notifySaved, failValidation }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { profile, refreshProfile } = useAuth();
  const { openUpgradeModal } = useSubscription();
  const gate = useSubscriptionGate();
  const data = useComplianceReportsData(userId);

  const [finality, setFinality] = useState<ComplianceReportFinality>('dgav_paa_pre');
  const [selectedCropId, setSelectedCropId] = useState(() => searchParams.get('cropId') ?? '');
  const [selectedEqId, setSelectedEqId] = useState(() => searchParams.get('equipmentId') ?? '');
  const [selectedCalId, setSelectedCalId] = useState('');
  const [includeAnalyticalAnnex, setIncludeAnalyticalAnnex] = useState(false);
  const [selectedSections, setSelectedSections] = useState<ComplianceSectionKey[]>(() => getDefaultSectionsForFinality('dgav_paa_pre'));
  const [isIssueConfirmOpen, setIsIssueConfirmOpen] = useState(false);
  const [revisingReport, setRevisingReport] = useState<ComplianceReportRecord | null>(null);
  const [isBusyPdf, setIsBusyPdf] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => { const id = window.setInterval(() => setNowMs(Date.now()), 30_000); return () => window.clearInterval(id); }, []);

  const activeCulture = data.cultures.find((c) => String(c.id) === selectedCropId) ?? data.cultures[0] ?? null;
  const activeEquipment = data.equipments.find((e) => e.id === selectedEqId) ?? data.equipments[0] ?? null;
  const eqCalibrations = useMemo(() => findCalibrationsForEquipment(data.calibrations, activeEquipment), [data.calibrations, activeEquipment]);
  const activeCalibration = eqCalibrations.find((c) => String(c.id) === selectedCalId) ?? eqCalibrations[0] ?? null;

  const quota = useMemo(() => computeAnnualQuotaStatus({
    planTier: gate.effectivePlan, customAnnualReportQuota: gate.annualReportQuota > 0 ? gate.annualReportQuota : null,
    extraReportCredits: 0, reports: data.reports, nowMs
  }), [gate.effectivePlan, gate.annualReportQuota, data.reports, nowMs]);

  const validation = useMemo(() => validateComplianceGaps({
    finality, profile, culture: activeCulture, equipment: activeEquipment, calibration: activeCalibration,
    inspections: data.inspections, mapFeatures: data.mapFeatures, efficiencyTests: data.efficiencyTests, operationDrafts: data.operationDrafts
  }), [finality, profile, activeCulture, activeEquipment, activeCalibration, data.inspections, data.mapFeatures, data.efficiencyTests, data.operationDrafts]);

  const identityLock: ComplianceIdentityLock = useMemo(() => ({
    nif: profile?.nif?.trim() || '', entityName: profile?.company_name?.trim() || `${profile?.first_name ?? ''} ${profile?.last_name ?? ''}`.trim() || 'Entidade não indicada',
    cropId: activeCulture ? String(activeCulture.id ?? activeCulture.name) : '', parcelarioIsip: activeCulture?.numeroParcelarioIsip?.trim() || '',
    equipmentId: activeEquipment?.id || '', serialOrPlate: activeEquipment?.uavDetails?.numeroSerieOuMatricula?.trim() || activeEquipment?.serialNumber?.trim() || '', finality
  }), [profile, activeCulture, activeEquipment, finality]);
  const issueGuard = useMemo(() => canIssueOfficialReport(quota, identityLock.nif), [quota, identityLock.nif]);
  const handleSelectFinality = (next: ComplianceReportFinality) => { setFinality(next); setSelectedSections(getDefaultSectionsForFinality(next)); };
  const buildActivePdf = (reportRef: string, issuedAt: Date, isDraft: boolean, hashSha256?: string) => buildCompliancePdfInput({
    reportRef, issuedAt, isDraft, versionLabel: 'Original', hashSha256, finality, identityLock, selectedSections, includeAnalyticalAnnex,
    customBrandingEnabled: gate.canAccess('customPdfBranding'), profile, culture: activeCulture, equipment: activeEquipment, calibration: activeCalibration,
    inspections: data.inspections, mapFeatures: data.mapFeatures, efficiencyTests: data.efficiencyTests, operationDrafts: data.operationDrafts
  });
  const handleDownloadDraftPdf = async () => {
    setIsBusyPdf(true);
    try { notifySaved(`Rascunho PDF com marca de água gerado (${(await downloadCompliancePdf(buildActivePdf(`DT-RASC-${quota.year}`, new Date(), true))).fileName} — 0 créditos).`); }
    finally { setIsBusyPdf(false); }
  };

  const handleConfirmIssue = async () => {
    if (!userId || !issueGuard.allowed) return failValidation({}, issueGuard.messagePt || 'Emissão bloqueada.');
    setIsBusyPdf(true);
    try {
      const now = new Date(), nowIso = now.toISOString();
      const reportRef = `DT-CONF-${quota.year}-${String(data.reports.length + 1).padStart(4, '0')}`;
      const hashSha256 = await computeComplianceSha256({ reportRef, identityLock, selectedSections, includeAnalyticalAnnex, issuedAt: nowIso });
      const sealedInput = buildActivePdf(reportRef, now, false, hashSha256);
      await db.compliance_reports.add({
        uid: userId, reportRef, planTier: gate.effectivePlan, finality, moment: resolveMomentFromFinality(finality),
        nif: identityLock.nif, cropId: identityLock.cropId, equipmentId: identityLock.equipmentId, identityLock,
        includeAccessoryTechReport: includeAnalyticalAnnex, selectedSections, payloadSnapshotJson: JSON.stringify(sealedInput),
        issuedAt: nowIso, revisedAt: null, revisionCount: 0, status: 'issued', hashSha256, createdAt: nowIso, updatedAt: nowIso
      });
      const out = await downloadCompliancePdf(sealedInput);
      setIsIssueConfirmOpen(false);
      notifySaved(`Relatório oficial ${reportRef} emitido e selado (${out.fileName}).`);
    } finally { setIsBusyPdf(false); }
  };

  const handleConfirmRevision = async (notes: string) => {
    if (!revisingReport?.id) return;
    const revGuard = validateReportRevision(revisingReport, revisingReport.identityLock, Date.now());
    if (!revGuard.allowed) return failValidation({}, revGuard.messagePt || 'Retificação bloqueada.');
    const revisedAt = new Date().toISOString();
    const hashSha256 = await computeComplianceSha256({ ref: revisingReport.reportRef, rev: 1, notes, lock: revisingReport.identityLock, revisedAt });
    await db.compliance_reports.update(revisingReport.id, { notes, revisedAt, revisionCount: 1, status: 'revised', hashSha256, updatedAt: revisedAt });
    notifySaved(`Revisão Rev. 1 de ${revisingReport.reportRef} selada com sucesso.`);
  };

  const handleRedownloadPdf = async (rep: ComplianceReportRecord) => {
    setIsBusyPdf(true);
    try { notifySaved(`Re-download gratuito concluído (${(await downloadCompliancePdf(restorePdfInputFromRecord(rep))).fileName}).`); }
    finally { setIsBusyPdf(false); }
  };

  const calDatePt = activeCalibration ? (activeCalibration.updatedAt || activeCalibration.createdAt || '').slice(0, 10).split('-').reverse().join('/') : '';
  const calVol = activeCalibration?.volumeCalibradoLHa ?? activeCalibration?.calculated_spray_volume_lha ?? null;
  const calSummaryTxt = activeCalibration ? `${calDatePt || 'Ativa'} · ${calVol != null ? `${Math.round(calVol)} L/ha` : 'N/D'}` : 'Sem calibração associada';
  const brandSub = profile?.co_branding?.technicianName || (identityLock.nif ? `NIF ${identityLock.nif}` : '');

  return (
    <div className="space-y-4 animate-fade-in">
      <section className="bg-[#114037] text-white rounded-3xl p-5 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1">
          <div className="bg-white/10 rounded-2xl p-3"><span className="text-[10px] uppercase font-bold text-emerald-200 block">Plano Atual</span><strong className="text-base font-black">{SAAS_PLAN_LABELS[gate.effectivePlan]}</strong></div>
          <div className="bg-white/10 rounded-2xl p-3"><span className="text-[10px] uppercase font-bold text-emerald-200 block">Emitidos ({quota.year})</span><strong className="text-base font-mono tabular-nums">{quota.usedThisYear} / {quota.annualQuota}</strong></div>
          <div className="bg-white/10 rounded-2xl p-3"><span className="text-[10px] uppercase font-bold text-emerald-200 block">Créditos Extra</span><strong className="text-base font-mono tabular-nums">{gate.creditsBalance}</strong></div>
          <div className="bg-white/10 rounded-2xl p-3"><span className="text-[10px] uppercase font-bold text-emerald-200 block">NIFs Vinculados</span><strong className="text-base font-mono tabular-nums">{quota.usedNifs.length} / {quota.multiNif ? '∞' : quota.maxAllowedNifs}</strong></div>
        </div>
        <button type="button" onClick={() => openUpgradeModal('Relatórios & Conformidade')} className="min-h-[48px] px-4 rounded-2xl bg-[#3CA64C] hover:bg-[#329040] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer touch-target shrink-0"><Sparkles className="w-4 h-4" /><span>Gerir Plano / Créditos</span></button>
      </section>

      <section className="bg-white p-5 rounded-3xl border border-slate-200 shadow-soft space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 flex-wrap">
          <h2 className="text-sm sm:text-base font-black text-[#114037] flex items-center gap-2"><FileCheck2 className="w-5 h-5 text-[#1D734B]" />Configurador de Relatório Oficial</h2>
          <span className="text-xs font-bold text-[#1D734B] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full font-mono">Completude: {validation.completenessPct}%</span>
        </div>
        <SearchableRoundedDropdown label="Finalidade Regulamentar" value={COMPLIANCE_FINALITY_LABELS[finality]} selectedId={finality} options={FINALITY_OPTS} usePortal onSelectOption={(o) => handleSelectFinality(o.id as ComplianceReportFinality)} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <SearchableRoundedDropdown label="Cultura / Parcela" value={activeCulture?.name || 'Sem parcela registada'} selectedId={activeCulture ? String(activeCulture.id) : ''} options={data.cultures.map((c) => ({ id: String(c.id), label: c.name }))} usePortal onSelectOption={(o) => setSelectedCropId(o.id)} />
          <div className="space-y-1.5">
            <SearchableRoundedDropdown label="Equipamento" value={activeEquipment?.name || 'Sem equipamento registado'} selectedId={activeEquipment?.id || ''} options={data.equipments.map((e) => ({ id: e.id, label: e.name }))} usePortal onSelectOption={(o) => { setSelectedEqId(o.id); setSelectedCalId(''); }} />
            {activeCalibration && <p className="text-[11px] font-bold text-[#114037] bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#3CA64C] shrink-0" /><span>Calibração associada: {calDatePt || 'Ativa'} · {calVol != null ? `${Math.round(calVol)} L/ha` : 'N/D'}</span></p>}
            {eqCalibrations.length > 1 && <SearchableRoundedDropdown label="Trocar Calibração do Equipamento" value={activeCalibration?.nomePerfil || 'Selecionar calibração'} selectedId={activeCalibration ? String(activeCalibration.id) : ''} options={eqCalibrations.map((c) => ({ id: String(c.id), label: `${c.nomePerfil || 'Calibração'} (${Math.round(c.volumeCalibradoLHa ?? c.calculated_spray_volume_lha ?? 0)} L/ha)` }))} usePortal onSelectOption={(o) => setSelectedCalId(o.id)} />}
          </div>
        </div>
        <div className="space-y-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">Secções do Dossier ({selectedSections.length}/{COMPLIANCE_SECTION_KEYS.length})</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {COMPLIANCE_SECTION_KEYS.map((k) => (
              <label key={k} className="min-h-[42px] flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 cursor-pointer">
                <input type="checkbox" checked={selectedSections.includes(k)} onChange={() => setSelectedSections((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))} className="w-4 h-4 accent-[#114037] rounded shrink-0" />
                <span className="truncate">{COMPLIANCE_SECTION_LABELS[k]}</span>
              </label>
            ))}
          </div>
          <label className="min-h-[48px] flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
            <input type="checkbox" checked={includeAnalyticalAnnex} onChange={(e) => setIncludeAnalyticalAnnex(e.target.checked)} className="w-4 h-4 accent-[#114037] rounded mt-0.5 shrink-0" />
            <span className="text-xs"><strong className="font-extrabold text-[#114037] block">+ Incluir Anexo Analítico Complementar</strong><span className="text-[11px] text-slate-600">Inclui cálculos EPPO LWA/TRV, curvas horárias de Pulverização &amp; Deriva (IRD), evidências fotográficas de Monitorização da Cultura, mapas EPSG:3763 de Limites Operacionais e indicadores de Controlo de Eficiência da Aplicação.</span></span>
          </label>
        </div>
        <ComplianceMissingFieldsAccordion finalityLabel={COMPLIANCE_FINALITY_LABELS[finality]} missingRequired={validation.missingRequired} onNavigate={(route) => navigate(route)} onSaveInline={async (fieldKey, value) => { const ok = await saveInlineComplianceField({ uid: userId, fieldKey, rawValue: value, culture: activeCulture, equipment: activeEquipment, refreshProfile }); if (ok) notifySaved('Campo guardado diretamente no perfil com sucesso!'); return ok; }} />
        {!issueGuard.allowed && issueGuard.messagePt && <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-950 flex items-center gap-2"><Lock className="w-4 h-4 shrink-0" /><span>{issueGuard.messagePt}</span></div>}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button type="button" disabled={isBusyPdf} onClick={handleDownloadDraftPdf} className="min-h-[48px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[#114037] font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer touch-target disabled:opacity-50"><Eye className="w-4 h-4" /><span>{isBusyPdf ? 'A gerar PDF…' : 'Pré-Visualizar Rascunho (Marca de Água — 0 créditos)'}</span></button>
          <button type="button" disabled={isBusyPdf || !issueGuard.allowed || !validation.isReadyForOfficialIssue} onClick={() => setIsIssueConfirmOpen(true)} className="min-h-[48px] px-5 rounded-2xl bg-[#114037] hover:bg-[#1D734B] text-white font-black text-xs inline-flex items-center gap-1.5 cursor-pointer touch-target disabled:opacity-45"><ShieldCheck className="w-4 h-4 text-[#3CA64C]" /><span>Emitir Relatório Oficial (Consome 1 Quota)</span></button>
        </div>
      </section>

      <EfficiencyComparisonPdfCard
        efficiencyTests={data.efficiencyTests} entityName={identityLock.entityName} nif={identityLock.nif}
        parcelName={activeCulture?.name || 'Sem parcela registada'} equipmentName={activeEquipment?.name || 'Sem equipamento registado'}
        calibrationSummary={calSummaryTxt} brandingEnabled={gate.canAccess('customPdfBranding')} brandingSubtitle={brandSub}
        notifySaved={notifySaved} failValidation={failValidation}
      />
      <ComplianceReportHistoryList reports={data.reports} nowMs={nowMs} onStartRevision={setRevisingReport} onDownloadSnapshot={handleRedownloadPdf} />
      <ComplianceIssueConfirmModal isOpen={isIssueConfirmOpen} identityLock={identityLock} isIssuing={isBusyPdf} onClose={() => setIsIssueConfirmOpen(false)} onConfirm={handleConfirmIssue} />
      <ComplianceRevisionModal report={revisingReport} onClose={() => setRevisingReport(null)} onConfirmRevision={handleConfirmRevision} />
    </div>
  );
};
