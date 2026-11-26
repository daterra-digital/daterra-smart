import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CompactPrescricaoTuple, CompactPrescricoesPayload } from '../src/features/ppp-consulta/ppp-cascade.helper.ts';
import type { SifitoUsoAutorizadoReal } from '../src/lib/etl/extractors/sifito-portal.harvester.ts';
import type { DimensaoIdentidadeProduto, EstadoSifito } from '../src/lib/models/identidade-core.schema.ts';

const ESTADOS_IDX: Record<EstadoSifito, number> = {
  EM_VIGOR: 0, CANCELADA_VENDA_PERMITIDA: 1, CANCELADA_USO_PERMITIDO: 2, CANCELADA_INTERDITA: 3,
};

export function sanitizeDaterraText(text: string): string {
  return text
    .replace(/\boficiais\b/gi, 'regulamentares')
    .replace(/\boficial\b/gi, 'regulamentar')
    .replace(/Rainfastness/gi, 'Resistência à lavagem');
}

function internString(val: string, arr: string[], map: Map<string, number>): number {
  let idx = map.get(val);
  if (idx === undefined) {
    idx = arr.length;
    arr.push(val);
    map.set(val, idx);
  }
  return idx;
}

export function buildCompactPrescricoes(rowsInput: readonly SifitoUsoAutorizadoReal[]): CompactPrescricoesPayload {
  const conds: string[] = [];
  const condMap = new Map<string, number>();
  const funcoes: string[] = [];
  const funcaoMap = new Map<string, number>();
  const volUnits: string[] = [];
  const volUnitMap = new Map<string, number>();
  const extras: string[] = [];
  const extraMap = new Map<string, number>();
  const seenKey = new Set<string>();
  const rows: CompactPrescricaoTuple[] = [];
  const dataRecolha = rowsInput[0]?.data_recolha ?? new Date().toLocaleDateString('pt-PT');

  for (const r of rowsInput) {
    const dedupeKey = `${r.apv_acm}|${r.estado_sifito}|${r.eppo_cultura}|${r.eppo_inimigo}|${r.ambiente_cultivo}|${r.dose_solo_ga_min}|${r.dose_solo_ga_max}|${r.estadios_bbch}`;
    if (seenKey.has(dedupeKey)) continue;
    seenKey.add(dedupeKey);

    const cIdx = internString(sanitizeDaterraText(r.condicoes_especificas || r.precaucoes_biologicas_mistura || 'Consultar condições no rótulo.'), conds, condMap);
    const fIdx = internString(sanitizeDaterraText(r.funcao || 'Outros'), funcoes, funcaoMap);
    const vIdx = internString(sanitizeDaterraText(r.unidade_volume_calda ?? ''), volUnits, volUnitMap);
    const packedExtra = sanitizeDaterraText([
      r.situacao_particular, r.ambiente_cultivo, r.uso_menor, r.um_no_rotulo, r.requerente_um,
      r.tipo_utilizacao, r.epoca_fenologica, r.tecnica_equipamento, r.autorizacao_finalidade,
      r.validade_finalidade, r.limite_comercializacao_finalidade, r.limite_utilizacao_finalidade,
    ].join('\u001f'));
    const eIdx = internString(packedExtra, extras, extraMap);

    rows.push([
      r.apv_acm, ESTADOS_IDX[r.estado_sifito] ?? 0, r.eppo_cultura, r.eppo_inimigo,
      r.dose_solo_ga_min, r.dose_solo_ga_max, r.unidade_ga, r.concentracao_min, r.concentracao_max, r.unidade_concentracao,
      r.volume_calda_min_l_ha, r.volume_calda_max_l_ha, r.max_aplicacoes, r.intervalo_minimo_dias,
      r.intervalo_seguranca_dias, r.intervalo_reentrada_horas, sanitizeDaterraText(r.estadios_bbch),
      r.zona_tampao_spe3_metros, cIdx, fIdx, vIdx, eIdx,
    ]);
  }

  return { data_recolha: dataRecolha, conds, funcoes, volUnits, extras, rows };
}

export interface PublicJsonStat { readonly ficheiro: string; readonly registos: number; readonly bytes: number; }

export function writePublicPppDataFiles(params: {
  readonly meta: Record<string, unknown>;
  readonly produtos: readonly DimensaoIdentidadeProduto[];
  readonly prescricoes: readonly SifitoUsoAutorizadoReal[];
}): PublicJsonStat[] {
  const dir = resolve(process.cwd(), 'public/data');
  mkdirSync(dir, { recursive: true });

  const authPayload = buildCompactPrescricoes(params.prescricoes.filter((p) => p.estado_sifito === 'EM_VIGOR'));
  const cancPayload = buildCompactPrescricoes(params.prescricoes.filter((p) => p.estado_sifito !== 'EM_VIGOR'));

  const files: Array<{ name: string; count: number; body: string }> = [
    { name: 'ppp-meta.json', count: 1, body: sanitizeDaterraText(JSON.stringify(params.meta)) },
    { name: 'ppp-produtos.json', count: params.produtos.length, body: sanitizeDaterraText(JSON.stringify(params.produtos)) },
    { name: 'ppp-finalidades-autorizadas.json', count: authPayload.rows.length, body: JSON.stringify(authPayload) },
    { name: 'ppp-finalidades-canceladas.json', count: cancPayload.rows.length, body: JSON.stringify(cancPayload) },
  ];

  return files.map((f) => {
    const outPath = resolve(dir, f.name);
    writeFileSync(outPath, `${f.body}\n`, { encoding: 'utf8' });
    return { ficheiro: `public/data/${f.name}`, registos: f.count, bytes: Buffer.byteLength(f.body, 'utf8') + 1 };
  });
}
