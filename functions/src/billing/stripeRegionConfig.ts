/**
 * DATERRA Smart — Configuração Base Firebase Cloud Functions v2 (europe-west1)
 * Módulo isolado para faturação Stripe e validação server-side Turnstile.
 */

import type { CallableOptions, HttpsOptions } from 'firebase-functions/v2/https';

export const BILLING_FUNCTION_REGION = 'europe-west1' as const;

export interface BillingRuntimeEnv {
  stripeSecretKey: string;
  stripeWebhookSecret: string;
  turnstileSecretKey: string;
}

export const STRIPE_CALLABLE_V2_OPTIONS: CallableOptions = {
  region: BILLING_FUNCTION_REGION,
  enforceAppCheck: false,
  timeoutSeconds: 60,
  memory: '256MiB',
};

export const STRIPE_WEBHOOK_V2_OPTIONS: HttpsOptions = {
  region: BILLING_FUNCTION_REGION,
  timeoutSeconds: 60,
  memory: '256MiB',
  cors: false,
};

export function readBillingEnv(env: NodeJS.ProcessEnv = process.env): BillingRuntimeEnv {
  return {
    stripeSecretKey: (env.STRIPE_SECRET_KEY || '').trim(),
    stripeWebhookSecret: (env.STRIPE_WEBHOOK_SECRET || '').trim(),
    turnstileSecretKey: (env.TURNSTILE_SECRET_KEY || '').trim(),
  };
}

export function assertBillingEnvReady(
  requiredKeys: Array<keyof BillingRuntimeEnv>,
  env: NodeJS.ProcessEnv = process.env
): BillingRuntimeEnv {
  const config = readBillingEnv(env);
  const missing = requiredKeys.filter((key) => !config[key]);

  if (missing.length > 0) {
    throw new Error(
      `[BillingConfig] Variáveis de ambiente em falta em ${BILLING_FUNCTION_REGION}: ${missing.join(', ')}`
    );
  }

  return config;
}
