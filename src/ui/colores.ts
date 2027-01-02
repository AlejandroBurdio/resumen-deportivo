import type { ClaveDeporte } from '../datos/deportes';

/** Valor CSS del color fijo de cada deporte. */
export const colorDeporte = (d: ClaveDeporte) => `var(--${d})`;

/** Fondo de cada escena: el tono claro del color de su deporte. Siempre lleva texto en tinta. */
const FONDOS: Record<string, string> = {
  crossfit: '#f0b41c',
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
export const fondoEscena = (figura: string): string => FONDOS[figura] ?? '#f0b41c';

/** Color ya resuelto para el tema actual, para pintar en canvas. */
export function resuelveColor(variable: string): string {
  const sonda = document.createElement('span');
  sonda.style.color = `var(--${variable})`;
  document.body.append(sonda);
  const color = getComputedStyle(sonda).color;
  sonda.remove();
  return color;
}
