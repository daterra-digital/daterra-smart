// src/features/compliance-reports/report-inline-save.service.ts
// Persistência inline direta nos Perfis (Utilizador / Cultura / Equipamento) a partir do Acordeão de Lacunas (<= 95 LOC)

import { doc, setDoc } from 'firebase/firestore';
import { db } from '../../db/db.ts';
import { firestoreDb } from '../../lib/firebaseClient.ts';
import type { ProfileCulture } from '../../db/types.ts';
import type { EquipmentRecord } from '../../schemas/equipment.schema.ts';

export interface SaveInlineComplianceFieldParams {
  uid: string;
  fieldKey: string;
  rawValue: string | boolean;
  culture: ProfileCulture | null;
  equipment: EquipmentRecord | null;
  refreshProfile?: () => Promise<void>;
}

const USER_PROFILE_KEYS = new Set([
  'nif',
  'cartaoAplicadorNumero',
  'autorizacaoOperadorAereoDgav',
  'registoOperadorUasAnac',
  'certificadoPilotoRemotoAnac'
]);

export async function saveInlineComplianceField({
  uid,
  fieldKey,
  rawValue,
  culture,
  equipment,
  refreshProfile
}: SaveInlineComplianceFieldParams): Promise<boolean> {
  if (!uid) return false;
  const strVal = typeof rawValue === 'string' ? rawValue.trim() : '';

  if (USER_PROFILE_KEYS.has(fieldKey)) {
    if (!strVal) return false;
    await setDoc(
      doc(firestoreDb, 'users', uid),
      { [fieldKey]: strVal, updated_at: new Date().toISOString() },
      { merge: true }
    );
    if (refreshProfile) await refreshProfile();
    return true;
  }

  if (fieldKey === 'numeroParcelarioIsip' && culture?.id != null) {
    if (!strVal) return false;
    await db.profiles_cultures.update(culture.id, {
      numeroParcelarioIsip: strVal,
      updated_at: new Date().toISOString()
    });
    return true;
  }

  if (equipment?.id) {
    if (fieldKey === 'uavNumeroSerieOuMatricula') {
      if (!strVal) return false;
      await db.equipments.update(equipment.id, {
        uavDetails: { ...(equipment.uavDetails ?? {}), numeroSerieOuMatricula: strVal },
        lastUpdatedAt: new Date().toISOString()
      });
      return true;
    }
    if (fieldKey === 'uavMtomKg') {
      const parsed = Number(strVal.replace(',', '.'));
      if (!Number.isFinite(parsed) || parsed <= 0) return false;
      await db.equipments.update(equipment.id, {
        uavDetails: { ...(equipment.uavDetails ?? {}), mtomKg: parsed },
        lastUpdatedAt: new Date().toISOString()
      });
      return true;
    }
    if (fieldKey === 'cippSeloNumero') {
      if (!strVal) return false;
      await db.equipments.update(equipment.id, {
        iso16122Inspection: { ...equipment.iso16122Inspection, cippSeloNumero: strVal },
        lastUpdatedAt: new Date().toISOString()
      });
      return true;
    }
    if (fieldKey === 'cippChecklistOk' && rawValue === true) {
      await db.equipments.update(equipment.id, {
        iso16122Inspection: {
          ...equipment.iso16122Inspection,
          pressureGaugeOk: true,
          antiDripValveOk: true,
          nozzleWearWithin10Pct: true
        },
        lastUpdatedAt: new Date().toISOString()
      });
      return true;
    }
  }
  return false;
}
