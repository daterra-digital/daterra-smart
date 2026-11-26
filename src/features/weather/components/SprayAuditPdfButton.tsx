// src/features/weather/components/SprayAuditPdfButton.tsx
// Botão único "Exportar PDF Auditável" (Solar Light Mode estrito, PT-PT, gating Pro + Branding Enterprise)

import React, { useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.tsx';
import { useSubscriptionGate } from '../../../hooks/useSubscriptionGate.ts';
import { FeatureGateBadge } from '../../../components/gating/FeatureGateBadge.tsx';
import { APP_VERSION_INFO } from '../../../config/versionInfo.ts';
import { resolveSprayAuditPdfInput } from '../../../services/pdf/spray-audit-pdf.resolver.ts';
import { mapSprayAuditPdfPayload } from '../../../services/pdf/spray-audit-pdf.mapper.ts';
import { downloadSprayAuditPdf } from '../../../services/pdf/spray-audit-pdf.generator.ts';
import type { FullWeatherData, WeatherLocation } from '../types.ts';
import type { ActiveMachineContext } from '../weatherWeekAggregator.ts';
import type { HourlyDriftPoint } from '../utils/weatherDriftTypes.ts';

export interface SprayAuditPdfButtonProps {
  readonly data: FullWeatherData;
  readonly locationName: string;
  readonly location?: WeatherLocation | null;
  readonly context?: ActiveMachineContext | null;
  readonly activePoint?: HourlyDriftPoint | null;
  readonly activeIrd: number | null;
  readonly hourlySeries?: readonly HourlyDriftPoint[];
  readonly scaleFactor?: number;
  readonly minScore?: number;
  readonly selectedIdx?: number;
}

export const SprayAuditPdfButton: React.FC<SprayAuditPdfButtonProps> = ({
  data, locationName, location, context, activePoint, activeIrd, hourlySeries, scaleFactor, minScore, selectedIdx
}) => {
  const { user, profile } = useAuth();
  const { canAccess } = useSubscriptionGate();
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canExportPdf = canAccess('pdfAuditReport');
  const customBrandingEnabled = canAccess('customPdfBranding');

  const handleExport = async () => {
    if (!canExportPdf || isExporting) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const rawInput = await resolveSprayAuditPdfInput({
        user,
        profile,
        appVersion: APP_VERSION_INFO.version,
        customBrandingEnabled,
        data,
        locationName,
        location,
        context,
        activePoint,
        activeIrd,
        hourlySeries,
        scaleFactor,
        minScore,
        selectedIdx
      });
      const payload = mapSprayAuditPdfPayload(rawInput);
      await downloadSprayAuditPdf(payload);
    } catch (err) {
      console.error('[SprayAuditPdfButton] Falha ao gerar relatório PDF:', err);
      setErrorMsg('Não foi possível gerar o PDF neste dispositivo.');
    } finally {
      setIsExporting(false);
    }
  };

  const buttonEl = (
    <button
      type="button"
      onClick={handleExport}
      disabled={!canExportPdf || isExporting}
      className="touch-target px-3.5 py-1.5 rounded-xl border border-[#114037] bg-[#114037] hover:bg-[#1D734B] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shrink-0"
    >
      {isExporting ? (
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
      ) : (
        <FileDown className="w-4 h-4" aria-hidden="true" />
      )}
      <span>{isExporting ? 'A gerar PDF...' : 'Exportar PDF Auditável'}</span>
    </button>
  );

  return (
    <div className="inline-flex flex-col items-end gap-1">
      {canExportPdf ? (
        buttonEl
      ) : (
        <FeatureGateBadge feature="pdfAuditReport" locked label="Exportar PDF Auditável">
          {buttonEl}
        </FeatureGateBadge>
      )}
      {errorMsg && (
        <span role="alert" className="text-[11px] font-semibold text-rose-700">
          {errorMsg}
        </span>
      )}
    </div>
  );
};
