import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ParametrosFisicoQuimicosSchema,
  type ParametrosFisicoQuimicos,
} from '../../src/lib/models/enriquecimento-cientifico.schema.ts';
import { CURATED_PHYSICOCHEM_BY_CAS } from './data/physicochem-cas.data.ts';

interface MetaShape {
  readonly parametros?: ParametrosFisicoQuimicos[];
  readonly [k: string]: unknown;
}

const META_PATH = resolve(process.cwd(), 'public/data/ppp-meta.json');
const REPORTS_PATH = resolve(process.cwd(), 'resources/ppp-sources/ppdb/reports-cache.json');

function summarize(params: readonly ParametrosFisicoQuimicos[]) {
  return {
    total: params.length,
    solubilidade: params.filter((p) => p.solubilidade_mg_l > 0).length,
    logKow: params.filter((p) => p.log_kow !== undefined).length,
    pkaOuNota: params.filter((p) => p.pka !== undefined || Boolean(p.pka_nota)).length,
    chuva: params.filter((p) => p.resistencia_chuva_horas !== undefined).length,
  };
}

function main(): void {
  const meta = JSON.parse(readFileSync(META_PATH, 'utf8')) as MetaShape;
  const reports = JSON.parse(readFileSync(REPORTS_PATH, 'utf8')) as Record<string, Partial<ParametrosFisicoQuimicos>>;
  const existing = meta.parametros ?? [];
  const before = summarize(existing);

  const enriched: ParametrosFisicoQuimicos[] = existing.map((item) => {
    const ppdb = reports[item.cas_number];
    const cur = CURATED_PHYSICOCHEM_BY_CAS[item.cas_number];
    const solRaw = item.solubilidade_mg_l > 0 ? item.solubilidade_mg_l : (ppdb?.solubilidade_mg_l && ppdb.solubilidade_mg_l > 0 ? ppdb.solubilidade_mg_l : (cur?.solubilidade_mg_l ?? 0));
    const kowRaw = item.log_kow ?? ppdb?.log_kow ?? cur?.log_kow;
    const pkaNum = item.pka ?? ppdb?.pka ?? cur?.pka;
    const pkaNota = pkaNum === undefined ? (cur?.pka_nota ?? 'Não ionizável') : undefined;
    const chuvaH = item.resistencia_chuva_horas ?? ppdb?.resistencia_chuva_horas ?? cur?.resistencia_chuva_horas ?? 3.0;
    const chuvaCls = cur?.resistencia_chuva_classe ?? (chuvaH <= 2 ? 'Elevada (1–2 h sem chuva)' : chuvaH <= 4 ? 'Boa (2–4 h sem chuva)' : 'Moderada (4–6 h sem chuva)');

    return ParametrosFisicoQuimicosSchema.parse({
      ...item,
      solubilidade_mg_l: solRaw,
      log_kow: kowRaw,
      pka: pkaNum,
      pka_nota: pkaNota,
      resistencia_chuva_horas: chuvaH,
      resistencia_chuva_classe: chuvaCls,
    });
  });

  const after = summarize(enriched);
  const nextMeta = { ...meta, gerado_em_iso: new Date().toISOString(), parametros: enriched };
  writeFileSync(META_PATH, `${JSON.stringify(nextMeta)}\n`, { encoding: 'utf8' });

  console.log('[ETL Físico-Químico]', JSON.stringify({ before, after }));
}

main();
