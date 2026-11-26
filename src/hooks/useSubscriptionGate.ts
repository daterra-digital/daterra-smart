// src/hooks/useSubscriptionGate.ts
// Hook React 19 reativo e offline-first para Gating SaaS 5 Escalões (<= 195 LOC)

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  SAAS_GATING_MATRIX,
  SubscriptionSnapshotSchema,
  canAccessFeature,
  canCreateEntity,
  extractSubscriptionFromProfile,
  getIrdHorizonHours,
  isTrialPlanActive,
  normalizePlanTier,
  resolveAnnualReportQuota,
  resolveEffectivePlan,
  type CachedSubscriptionSnapshot,
  type SaasEntityKind,
  type SaasFeatureKey,
  type SaasPlan,
  type SubscriptionSnapshotState
} from '../config/saas-gating.config';

export const SUBSCRIPTION_GATE_CACHE_KEY = 'DATERRA_SUBSCRIPTION_GATE_CACHE_V1';

const DEFAULT_SNAPSHOT: SubscriptionSnapshotState = {
  basePlan: 'free',
  trialPlan: null,
  trialEndsAt: null,
  creditsBalance: 0,
  customAnnualReportQuota: null,
  extraReportCredits: 0
};

function readCachedSubscription(uid: string): CachedSubscriptionSnapshot | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(SUBSCRIPTION_GATE_CACHE_KEY);
    if (!raw) return null;
    const rawObj = JSON.parse(raw) as Record<string, unknown>;
    if (rawObj && typeof rawObj === 'object') {
      rawObj.basePlan = normalizePlanTier(rawObj.basePlan);
      rawObj.trialPlan = rawObj.trialPlan ? normalizePlanTier(rawObj.trialPlan) : null;
    }
    const parsed = SubscriptionSnapshotSchema.safeParse(rawObj);
    if (!parsed.success || parsed.data.uid !== uid) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCachedSubscription(uid: string, state: SubscriptionSnapshotState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const payload: CachedSubscriptionSnapshot = {
      uid,
      basePlan: state.basePlan,
      trialPlan: state.trialPlan,
      trialEndsAt: state.trialEndsAt,
      creditsBalance: state.creditsBalance,
      customAnnualReportQuota: state.customAnnualReportQuota,
      extraReportCredits: state.extraReportCredits,
      updatedAtMs: Date.now()
    };
    window.localStorage.setItem(SUBSCRIPTION_GATE_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignorar falhas de quota/acesso ao localStorage em modo privado
  }
}

export function clearCachedSubscriptionGate(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(SUBSCRIPTION_GATE_CACHE_KEY);
  } catch {
    // Ignorar erros de storage
  }
}

export interface SubscriptionGateResult {
  effectivePlan: SaasPlan;
  isTrialActive: boolean;
  trialEndsAt: number | null;
  creditsBalance: number;
  annualReportQuota: number;
  maxAllowedNifs: number;
  multiNif: boolean;
  multiUserTeam: boolean;
  canAccess: (featureKey: SaasFeatureKey) => boolean;
  canCreate: (entity: SaasEntityKind, currentCount: number) => boolean;
  irdHorizonHours: number;
  isLoading: boolean;
}

function toSnapshotState(cached: CachedSubscriptionSnapshot): SubscriptionSnapshotState {
  return {
    basePlan: cached.basePlan,
    trialPlan: cached.trialPlan,
    trialEndsAt: cached.trialEndsAt,
    creditsBalance: cached.creditsBalance,
    customAnnualReportQuota: cached.customAnnualReportQuota ?? null,
    extraReportCredits: cached.extraReportCredits ?? 0
  };
}

export function useSubscriptionGate(): SubscriptionGateResult {
  const { user, profile, isAuthLoading } = useAuth();
  const uid = user?.uid ?? user?.id ?? null;

  const [cachedState, setCachedState] = useState<SubscriptionSnapshotState | null>(() => {
    const cached = uid ? readCachedSubscription(uid) : null;
    return cached ? toSnapshotState(cached) : null;
  });

  useEffect(() => {
    if (!uid) {
      clearCachedSubscriptionGate();
      setCachedState(null);
      return;
    }

    if (profile) {
      const liveState = extractSubscriptionFromProfile(profile as Record<string, unknown>);
      writeCachedSubscription(uid, liveState);
      setCachedState(liveState);
      return;
    }

    const restored = readCachedSubscription(uid);
    if (restored) {
      setCachedState(toSnapshotState(restored));
    }
  }, [uid, profile]);

  const activeSnapshot = useMemo<SubscriptionSnapshotState>(() => {
    if (profile) return extractSubscriptionFromProfile(profile as Record<string, unknown>);
    if (uid && cachedState) return cachedState;
    if (uid) {
      const syncCached = readCachedSubscription(uid);
      if (syncCached) return toSnapshotState(syncCached);
    }
    return DEFAULT_SNAPSHOT;
  }, [profile, uid, cachedState]);

  const nowMs = Date.now();

  const effectivePlan = useMemo<SaasPlan>(
    () =>
      resolveEffectivePlan({
        basePlan: activeSnapshot.basePlan,
        trialPlan: activeSnapshot.trialPlan,
        trialEndsAt: activeSnapshot.trialEndsAt,
        nowMs
      }),
    [activeSnapshot.basePlan, activeSnapshot.trialPlan, activeSnapshot.trialEndsAt, nowMs]
  );

  const isTrialActive = useMemo<boolean>(
    () => isTrialPlanActive(activeSnapshot.trialPlan, activeSnapshot.trialEndsAt, nowMs),
    [activeSnapshot.trialPlan, activeSnapshot.trialEndsAt, nowMs]
  );

  const canAccess = useCallback(
    (featureKey: SaasFeatureKey): boolean => canAccessFeature(effectivePlan, featureKey),
    [effectivePlan]
  );

  const canCreate = useCallback(
    (entity: SaasEntityKind, currentCount: number): boolean =>
      canCreateEntity(effectivePlan, entity, currentCount),
    [effectivePlan]
  );

  const irdHorizonHours = useMemo<number>(() => getIrdHorizonHours(effectivePlan), [effectivePlan]);
  const annualReportQuota = useMemo<number>(
    () => resolveAnnualReportQuota(effectivePlan, activeSnapshot.customAnnualReportQuota, activeSnapshot.extraReportCredits),
    [effectivePlan, activeSnapshot.customAnnualReportQuota, activeSnapshot.extraReportCredits]
  );
  const planLimits = SAAS_GATING_MATRIX[effectivePlan];
  const isLoading = isAuthLoading && !cachedState && !profile;

  return {
    effectivePlan,
    isTrialActive,
    trialEndsAt: activeSnapshot.trialEndsAt,
    creditsBalance: activeSnapshot.creditsBalance,
    annualReportQuota,
    maxAllowedNifs: planLimits.maxAllowedNifs,
    multiNif: planLimits.multiNif,
    multiUserTeam: planLimits.multiUserTeam,
    canAccess,
    canCreate,
    irdHorizonHours,
    isLoading
  };
}
