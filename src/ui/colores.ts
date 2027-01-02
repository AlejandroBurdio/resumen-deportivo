import type { ClaveDeporte } from '../datos/deportes';

/** Valor CSS del color fijo de cada deporte. */
export const colorDeporte = (d: ClaveDeporte) => `var(--${d})`;

/** Los mismos, en claro, para lo que se pinta fuera del CSS: el vídeo y las figuras. */
export const COLORES: Record<ClaveDeporte, string> = {
  natacion: '#00a890',
  carrera: '#f47230',
  ciclismo: '#257de0',
  paseo: '#008a17',
  senderismo: '#6a4ce2',
  trail: '#ee7fac',
  fuerza: '#f2a600',
  hiit: '#a3123a',
  otros: '#877e6d',
};

/** Los de los discos de competición, del más pesado al más ligero: aquí, del entreno más duro al más suave. */
export const COLOR_TIPO = ['#b5172a', '#2257c4', '#f4bb10', '#3fa66b'] as const;
/** Mientras no se ha leído el pulso, o si no lo hay. */
export const SIN_TIPO = '#efe9dc';

/** El del año entero, que no es de ningún deporte. */
export const FONDO_ANIO = '#c9d6dc';

/** Fondo de cada escena. Siempre lleva texto en tinta. */
const FONDOS: Record<string, string> = {
  fuerza: '#b9c4cc',
  hiit: '#ecc8c1',
  jacks: '#dccdb6',
  andar: '#9fd0b0',
  senderismo: '#c3b4f0',
  correr: '#f59a6e',
  trail: '#f3a9c6',
  bici: '#8cc0f2',
  nadar: '#8fdcd0',
  remo: '#e9b4a0',
  raqueta: '#dfe07a',
  futbol: '#b5dc8f',
  esqui: '#b4d6f0',
  yoga: '#dcc3ea',
  boxeo: '#f0a59b',
  baile: '#f4b3d0',
  otros: '#d5cfc3',
};
export const fondoEscena = (figura: string): string => FONDOS[figura] ?? FONDO_ANIO;

/** Color ya resuelto para el tema actual, para pintar en canvas. */
export function resuelveColor(variable: string): string {
  const sonda = document.createElement('span');
  sonda.style.color = `var(--${variable})`;
  document.body.append(sonda);
  const color = getComputedStyle(sonda).color;
  sonda.remove();
  return color;
}
