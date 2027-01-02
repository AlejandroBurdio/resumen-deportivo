/** El orden es el de apilado en las gráficas: separa los colores que se confunden con daltonismo. */
export const DEPORTES = {
  natacion: 'Natación',
  carrera: 'Carrera',
  ciclismo: 'Ciclismo',
  fuerza: 'CrossFit y fuerza',
  senderismo: 'Senderismo',
  trail: 'Trail',
  paseo: 'Caminar',
  otros: 'Otros',
} as const;

export type ClaveDeporte = keyof typeof DEPORTES;
export const CLAVES_DEPORTE = Object.keys(DEPORTES) as ClaveDeporte[];

export function esDeporte(clave: string): clave is ClaveDeporte {
  return Object.hasOwn(DEPORTES, clave);
}

// El orden importa: "trail_running" es trail, no carrera.
const REGLAS: [RegExp, ClaveDeporte][] = [
  [/trail_running|ultra_run/, 'trail'],
  [/running|^run$/, 'carrera'],
  [/cycling|biking|bike|bmx|cyclocross/, 'ciclismo'],
  [/swim/, 'natacion'],
  [/hiking|mountaineering|rucking/, 'senderismo'],
  [/walking|^walk$/, 'paseo'],
  [/strength|fitness_equipment|cardio|hiit|elliptical|stair|pilates|yoga|training/, 'fuerza'],
];

export function clasifica(tipo: string | null): ClaveDeporte {
  const t = (tipo ?? '').toLowerCase();
  return REGLAS.find(([patron]) => patron.test(t))?.[1] ?? 'otros';
}
