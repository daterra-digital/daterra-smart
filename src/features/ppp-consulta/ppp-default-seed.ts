import type { PppSyncPayload } from '../../lib/database/ppp-sync.service.ts';

export const EMPTY_PPP_PAYLOAD: PppSyncPayload = {
  produtos: [],
  lmrEnvelopes: [],
  ecotoxicologiaEnvelopes: [],
  parametros: [],
  stewardship: {
    pilulas: [],
    regras_mitigacao: [],
  },
};
