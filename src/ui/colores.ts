import type { ClaveDeporte } from '../datos/deportes';

/** Valor CSS del color fijo de cada deporte. */
export const colorDeporte = (d: ClaveDeporte) => `var(--${d})`;

/** Color ya resuelto para el tema actual, para pintar en canvas. */
export function resuelveColor(variable: string): string {
  const sonda = document.createElement('span');
  sonda.style.color = `var(--${variable})`;
  document.body.append(sonda);
  const color = getComputedStyle(sonda).color;
  sonda.remove();
  return color;
}
