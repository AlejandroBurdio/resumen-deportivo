/*
 * Conversiones de summarizedActivities. Garmin no documenta estas unidades:
 * si una exportación real las contradice, se corrigen aquí y en ningún otro sitio.
 */
const KJ_POR_KCAL = 4.19;

export const cmAMetros = (cm: number) => cm / 100;
export const msASegundos = (ms: number) => ms / 1000;
/** `avgSpeed` y `maxSpeed` vienen divididas entre 10. */
export const velocidadAMs = (v: number) => v * 10;
export const kjAKcal = (kj: number) => kj / KJ_POR_KCAL;

/** Diferencia relativa admitida entre distancia/duración y la velocidad media exportada. */
export const TOLERANCIA_VELOCIDAD = 0.05;

/** Comprueba las conversiones entre sí. Devuelve null si falta algún dato. */
export function velocidadCuadra(
  metros: number | null,
  segundos: number | null,
  metrosPorSegundo: number | null,
): boolean | null {
  if (metros === null || !segundos || !metrosPorSegundo) return null;
  return Math.abs(metros / segundos / metrosPorSegundo - 1) <= TOLERANCIA_VELOCIDAD;
}
