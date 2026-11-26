const BBCH_DECADE_LABEL: Readonly<Record<number, string>> = {
  0: 'germinação / abrolhamento',
  1: 'desenvolvimento foliar',
  2: 'afilhamento / formação de rebentos',
  3: 'alongamento dos ramos',
  4: 'desenvolvimento das partes vegetativas',
  5: 'emergência da inflorescência / botão floral',
  6: 'floração',
  7: 'desenvolvimento do fruto',
  8: 'maturação do fruto e semente',
  9: 'senescência / repouso vegetativo',
};

function describeBbchCode(codeStr: string): string {
  const num = Number(codeStr);
  if (!Number.isFinite(num) || num < 0 || num > 99) return `BBCH ${codeStr}`;
  const decade = Math.floor(num / 10);
  const stage = BBCH_DECADE_LABEL[decade] ?? 'estádio fenológico específico';
  return `${stage} (BBCH ${codeStr})`;
}

export interface EpocaFenologicaTraduzida {
  readonly textoPrincipal: string;
  readonly faixaBbch: string | null;
  readonly resumoFenologico: string;
}

export function traduzirIntervaloBbch(textoRaw: string): EpocaFenologicaTraduzida {
  const clean = textoRaw.replace(/\s+/g, ' ').trim() || 'Conforme rótulo autorizado.';
  const rangeRx = /\bBBCH\s*(\d{2})\s*(?:[-–a]|até)\s*(\d{2})\b/i.exec(clean);
  if (rangeRx) {
    const c1 = rangeRx[1];
    const c2 = rangeRx[2];
    const d1 = describeBbchCode(c1);
    const d2 = describeBbchCode(c2);
    const resumo = c1 === c2
      ? `Fase recomendada: ${d1}.`
      : `Desde ${d1} até ${d2}.`;
    return { textoPrincipal: clean, faixaBbch: `BBCH ${c1}–${c2}`, resumoFenologico: resumo };
  }
  const singleRx = /\bBBCH\s*(\d{2})\b/i.exec(clean);
  if (singleRx) {
    return {
      textoPrincipal: clean,
      faixaBbch: `BBCH ${singleRx[1]}`,
      resumoFenologico: `Fase indicada: ${describeBbchCode(singleRx[1])}.`,
    };
  }
  return { textoPrincipal: clean, faixaBbch: null, resumoFenologico: 'Aplicar segundo estado fenológico descrito no rótulo.' };
}

export interface CondicoesEstruturadas {
  readonly agronomicas: readonly string[];
  readonly ambientaisSpe: readonly string[];
  readonly operacionais: readonly string[];
}

const AMB_RX = /(?:SPe\d|zona\s+tamp[aã]o|linhas?\s+de\s+[aá]gua|abelha|polinizador|flora[çc][aã]o|aqu[aá]tic|peixe|deriva|[aá]guas\s+subterr|escorr[eê]ncia|solo)/i;
const OPE_RX = /(?:luva|fato|m[aá]scara|prote[çc][aã]o|reentrada|equipamento|embalag|armazen|aplicador|n\.?[ºo]\s*m[aá]x|intervalo\s+m[ií]n|uso\s+profissional|n[aã]o\s+profissional|interdit|proibid)/i;

export function estruturarCondicoesEspecificas(rawCondicoes: string): CondicoesEstruturadas {
  const clean = rawCondicoes.replace(/\s+/g, ' ').trim();
  if (!clean || clean === '-') {
    return {
      agronomicas: ['Consultar condições agronómicas no rótulo autorizado.'],
      ambientaisSpe: [],
      operacionais: [],
    };
  }

  const clauses = clean
    .split(/(?:\s*;\s*|\.\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9]))/)
    .map((s) => s.replace(/\.$/, '').trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const agronomicas: string[] = [];
  const ambientaisSpe: string[] = [];
  const operacionais: string[] = [];

  for (const c of clauses) {
    const key = c.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (AMB_RX.test(c)) ambientaisSpe.push(c);
    else if (OPE_RX.test(c)) operacionais.push(c);
    else agronomicas.push(c);
  }

  return { agronomicas, ambientaisSpe, operacionais };
}
