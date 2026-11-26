import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import type { DimensaoIdentidadeProduto } from '../../models/identidade-core.schema.ts';
import { fetchComResiliencia } from '../http-client.service.ts';

export interface AgroManualResourceRule {
  readonly id: string;
  readonly url: string;
  readonly distintivo: string | null;
}

export const AGROMANUAL_RESOURCES: readonly AgroManualResourceRule[] = [
  { id: 'portal-index', url: 'https://www.agromanual.pt/index.php', distintivo: null },
  { id: 'distribuidores', url: 'https://www.agromanual.pt/distribuidores.php', distintivo: null },
  { id: 'usos-menores', url: 'https://www.agromanual.pt/doc/Usos%20Menores%202025.pdf', distintivo: 'Usos Menores' },
  { id: 'uso-nao-prof', url: 'https://www.agromanual.pt/doc/Produtos%20de%20Uso%20Nao%20Profissional%202025.pdf', distintivo: 'Uso Não Profissional' },
  { id: 'aplic-espec', url: 'https://www.agromanual.pt/doc/Produtos%20de%20aplicacao%20especializada%202025.pdf', distintivo: 'Aplicação Especializada' },
  { id: 'mpb', url: 'https://www.agromanual.pt/doc/Modo_de_Producao_Biologico_2025.pdf', distintivo: 'Modo de Produção Biológico' },
];

export interface AgroManualAuditReport {
  readonly fonte_estado: 'REAL_EXTRAIDO' | 'INDISPONIVEL_SEM_FALLBACK_FICTICIO';
  readonly recursos_ativos: number;
  readonly correspondencias_apv: number;
  readonly correspondencias_nome: number;
  readonly notas: readonly string[];
}

const CACHE_PATH = resolve(process.cwd(), 'resources/ppp-sources/agromanual/agromanual-cache.json');
const UA = 'DATERRA-Smart-ETL/1.0 (+https://daterra.pt)';

function extractPdfOrHtmlText(buf: Buffer): string {
  const latin = buf.toString('latin1');
  if (!latin.startsWith('%PDF')) return buf.toString('utf8');

  const chunks: string[] = [latin.replace(/[^\x20-\x7E\xA0-\xFF\r\n]+/g, ' ')];
  const streamRx = /stream[\r\n]+([\s\S]*?)[\r\n]+endstream/g;
  for (let m = streamRx.exec(latin); m !== null; m = streamRx.exec(latin)) {
    try {
      const start = latin.indexOf(m[1], m.index);
      const slice = buf.subarray(start, start + m[1].length);
      const inflated = inflateSync(slice).toString('latin1');
      const parens = [...inflated.matchAll(/\(([^()]{2,120})\)/g)].map((x) => x[1]).join(' ');
      if (parens) chunks.push(parens);
    } catch { /* stream not FlateDecode */ }
  }
  return chunks.join('\n');
}

function indexTokensFromText(rawText: string): { apvs: Set<string>; upperNames: Set<string> } {
  const apvs = new Set<string>();
  const upperNames = new Set<string>();
  for (const m of rawText.matchAll(/\b(AV|APV|ACP)\s*[-.:]?\s*(\d{3,5})\b/gi)) {
    apvs.add(`${m[1].toUpperCase()} ${m[2]}`);
  }
  for (const line of rawText.split(/[\r\n;]+/)) {
    const clean = line.replace(/\s+/g, ' ').trim();
    if (clean.length >= 4 && clean.length <= 40 && /^[A-Z0-9\s%.,+/-]+$/.test(clean)) {
      upperNames.add(clean.toUpperCase());
    }
  }
  return { apvs, upperNames };
}

interface CachedResourceEntry { readonly apvs: string[]; readonly upperNames: string[]; readonly fetchedAt: string; }

function loadCache(): Record<string, CachedResourceEntry> {
  if (!existsSync(CACHE_PATH)) return {};
  try { return JSON.parse(readFileSync(CACHE_PATH, 'utf8')) as Record<string, CachedResourceEntry>; } catch { return {}; }
}

/** Validador auxiliar complementar AgroManual — subordinado estritamente ao SIFITO/DGAV. */
export class AgroManualAuxiliaryValidator {
  private readonly enableLiveFetch: boolean;
  constructor(options: { readonly enableLiveFetch?: boolean } = {}) { this.enableLiveFetch = options.enableLiveFetch ?? true; }

  public async validarProdutos(
    produtos: readonly DimensaoIdentidadeProduto[],
  ): Promise<{ readonly produtos: DimensaoIdentidadeProduto[]; readonly report: AgroManualAuditReport }> {
    const cache = loadCache();
    let cacheDirty = false;
    let recursosAtivos = 0;
    const apvBadges = new Map<string, Set<string>>();
    const nameBadges = new Map<string, Set<string>>();
    const notas: string[] = [];

    for (const res of AGROMANUAL_RESOURCES) {
      let entry = cache[res.id];
      if (!entry && this.enableLiveFetch) {
        try {
          const resp = await fetchComResiliencia(res.url, { headers: { 'User-Agent': UA } }, { maxRetries: 1, baseDelayMs: 250 });
          if (resp.ok) {
            const txt = extractPdfOrHtmlText(Buffer.from(await resp.arrayBuffer()));
            const idx = indexTokensFromText(txt);
            entry = { apvs: Array.from(idx.apvs), upperNames: Array.from(idx.upperNames).slice(0, 2000), fetchedAt: new Date().toISOString() };
            cache[res.id] = entry;
            cacheDirty = true;
          }
        } catch {
          notas.push(`Recurso auxiliar indisponível (${res.id})`);
        }
      }
      if (!entry) continue;
      recursosAtivos += 1;
      if (!res.distintivo) continue;
      for (const apv of entry.apvs) {
        const s = apvBadges.get(apv) ?? new Set<string>();
        s.add(res.distintivo);
        apvBadges.set(apv, s);
      }
      for (const nm of entry.upperNames) {
        const s = nameBadges.get(nm) ?? new Set<string>();
        s.add(res.distintivo);
        nameBadges.set(nm, s);
      }
    }

    if (cacheDirty) {
      try { mkdirSync(dirname(CACHE_PATH), { recursive: true }); writeFileSync(CACHE_PATH, `${JSON.stringify(cache, null, 2)}\n`, 'utf8'); } catch { /* noop */ }
    }

    let corrApv = 0;
    let corrNome = 0;
    const enriquecidos = produtos.map((prod) => {
      const matched = new Set<string>(prod.distintivos_complementares ?? []);
      const byApv = apvBadges.get(prod.apv_acm.toUpperCase());
      if (byApv) {
        corrApv += 1;
        for (const d of byApv) matched.add(d);
      } else {
        const byName = nameBadges.get(prod.nome_comercial.trim().toUpperCase());
        if (byName) {
          corrNome += 1;
          for (const d of byName) matched.add(d);
        }
      }
      if (matched.size === 0) return prod;
      return { ...prod, distintivos_complementares: Array.from(matched).sort((a, b) => a.localeCompare(b, 'pt-PT')) };
    });

    return {
      produtos: enriquecidos,
      report: {
        fonte_estado: recursosAtivos > 0 ? 'REAL_EXTRAIDO' : 'INDISPONIVEL_SEM_FALLBACK_FICTICIO',
        recursos_ativos: recursosAtivos,
        correspondencias_apv: corrApv,
        correspondencias_nome: corrNome,
        notas,
      },
    };
  }
}
