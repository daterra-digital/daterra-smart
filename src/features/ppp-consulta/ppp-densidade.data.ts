import { classificarGrupoCultura } from './ppp-culturas-grupos.helper.ts';

export type DensidadeCulturaGrupo = 'vinha' | 'fruteiras' | 'baixa';

export interface DensidadeEppoOption {
  readonly id: string;
  readonly grupo: 'vinha' | 'fruteiras';
  readonly label: string;
  readonly indice: number;
  readonly svg: string;
  readonly descricao: string;
}

export function buildDensidadeSvgUrl(ficheiro: string): string {
  const baseUrl = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${baseUrl.replace(/\/?$/, '/')}assets/eppo-densidade/${ficheiro}`;
}

export function classificarCulturaGrupo3D(culturaTexto?: string | null): DensidadeCulturaGrupo {
  const raw = (culturaTexto ?? '').trim();
  if (!raw) return 'baixa';
  if (/^VITVI$/i.test(raw)) return 'vinha';
  if (/^(OLEEU|MALDO|PYUCO|PRNPS|CIDSS|CORAV|JUGRE|FRAGAN|ACTCH|FICCA|PUNGR)$/i.test(raw)) return 'fruteiras';
  const grupo = classificarGrupoCultura(raw);
  if (grupo === 'Vinha') return 'vinha';
  if (grupo === 'Fruteiras' || grupo === 'Olival') return 'fruteiras';
  return 'baixa';
}

export const DENSIDADE_VINHA_OPTIONS: readonly DensidadeEppoOption[] = [
  { id: 'vinha-1', grupo: 'vinha', label: 'Muito pouco denso', indice: 0.65, svg: 'vinha-densidade-1.svg', descricao: 'Rebentação inicial; elevada abertura à luz.' },
  { id: 'vinha-2', grupo: 'vinha', label: 'Pouco denso', indice: 0.80, svg: 'vinha-densidade-2.svg', descricao: 'Crescimento ativo com copa arejada.' },
  { id: 'vinha-3', grupo: 'vinha', label: 'Denso', indice: 1.00, svg: 'vinha-densidade-3.svg', descricao: 'Copa adulta padrão; referência de rótulo.' },
  { id: 'vinha-4', grupo: 'vinha', label: 'Muito denso', indice: 1.20, svg: 'vinha-densidade-4.svg', descricao: 'Sebe muito fechada e vigorosa; alta folhagem.' },
];

export const DENSIDADE_FRUTEIRAS_OPTIONS: readonly DensidadeEppoOption[] = [
  { id: 'fruteiras-1', grupo: 'fruteiras', label: 'Muito pouco denso', indice: 0.70, svg: 'fruteiras-densidade-1.svg', descricao: 'Abertura inicial; máxima penetração de luz.' },
  { id: 'fruteiras-2', grupo: 'fruteiras', label: 'Pouco denso', indice: 0.80, svg: 'fruteiras-densidade-2.svg', descricao: 'Copa aberta ou pomar jovem pós-poda.' },
  { id: 'fruteiras-3', grupo: 'fruteiras', label: 'Denso', indice: 1.00, svg: 'fruteiras-densidade-3.svg', descricao: 'Pomar adulto padrão; densidade de referência.' },
  { id: 'fruteiras-4', grupo: 'fruteiras', label: 'Muito denso', indice: 1.20, svg: 'fruteiras-densidade-4.svg', descricao: 'Copa densa e sombreada; exige maior calda.' },
];

export function getDensidadeOptionsForCultura(culturaTexto?: string | null): readonly DensidadeEppoOption[] {
  const grp = classificarCulturaGrupo3D(culturaTexto);
  if (grp === 'vinha') return DENSIDADE_VINHA_OPTIONS;
  if (grp === 'fruteiras') return DENSIDADE_FRUTEIRAS_OPTIONS;
  return [];
}

export const EPPO_DENSIDADE_FONTES_BIBLIOGRAFICAS: readonly string[] = [
  'EPPO (2021). EPPO Standard PP 1/239 (3): Dose expression for plant protection products. EPPO Bulletin, 51(1), 10–33.',
  'Gil, E., Campos, J., Ortega, P., Llop, J., Gras, A., Armengol, E., Salcedo, R., & Gallart, M. (2019). DOSAVIÑA: Tool to calculate the optimal volume rate and pesticide amount in vineyard spray applications based on a modified leaf wall area method. Computers and Electronics in Agriculture, 160, 117–130.',
  'Román, C., Arnó, J., & Planas, S. (2022). Pesticide dose adjustment in fruit and grapevine orchards by DOSA3D: Fundamentals of the system and on-farm validation. Science of The Total Environment, 808, 152158.',
  'Salas, B., Salcedo, R., Ortega, P., Grella, M., & Gil, E. (2023). Use of ultrasound sensors to characterize canopy density and adjust spray volume in fruit orchards. Biosystems Engineering / Crop Protection.',
  'Sutton, T. B., & Unrath, C. R. (1984). Evaluation of the Tree-Row-Volume concept with density adjustments in relation to spray deposits in apple orchards. Plant Disease, 68(6), 480–484.',
  'Sutton, T. B., & Unrath, C. R. (1988). Evaluation of the Tree-Row-Volume model for full-season pesticide application on apples. Plant Disease, 72(7), 629–632.',
];
