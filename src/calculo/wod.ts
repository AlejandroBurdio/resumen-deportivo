import type { Actividad } from '../datos/modelo';

/*
 * Garmin guarda un WOD como «HIIT» o «Fuerza», sin decir si fue AMRAP, EMOM o
 * por tiempo. Lo que sí deja es el pulso: aquí se mira su forma y se dice solo
 * lo que se puede ver en ella.
 */

/** Segundos entre valores de la curva. */
export const PASO_CURVA = 10;
/** Parte del pulso máximo a partir de la cual se considera que se va fuerte. */
export const FUERTE = 0.8;
/** Pulsaciones que tiene que bajar y volver a subir para contar una ronda. */
const ONDA = 12;

export type Curva = (number | null)[];

/** Pulso cada diez segundos. null si no hay bastante para estudiarlo. */
export function curvaDe(t: readonly number[], pulso: readonly (number | null)[]): Curva | null {
  const puntos = t.flatMap((s, i) => {
    const p = pulso[i];
    return p === null || p === undefined || p < 30 ? [] : [[s, p] as const];
  });
  const fin = puntos.at(-1)?.[0] ?? 0;
  const inicio = puntos[0]?.[0] ?? 0;
  if (puntos.length < 20 || fin - inicio < 180) return null;
  const curva: Curva = [];
  let i = 0;
  for (let s = inicio; s <= fin; s += PASO_CURVA) {
    while (i < puntos.length - 2 && (puntos[i + 1]?.[0] ?? Infinity) <= s) i++;
    const p = puntos[i];
    // Sin lectura en un minuto: hueco, no una línea inventada.
    curva.push(p && Math.abs(p[0] - s) <= 60 ? p[1] : null);
  }
  return curva;
}

export const CLASES = {
  seguido: 'De un tirón',
  rondas: 'Por rondas',
  series: 'Series y descanso',
  suave: 'Suaves',
} as const;
export type ClaseWod = keyof typeof CLASES;

export interface Wod {
  clase: ClaseWod;
  /** Segundos por encima del 80 % del pulso máximo. */
  fuerte: number;
  /** El tramo fuerte más largo, en segundos, y dónde empieza dentro de la curva. */
  tramo: number;
  desde: number;
  /** Veces que el pulso baja y vuelve a subir. */
  ondas: number;
}

export function estudia(curva: Curva, maximo: number): Wod {
  const suave = curva.map((_, i) => {
    const v = curva.slice(Math.max(0, i - 1), i + 2).filter((x) => x !== null);
    return v.length === 0 ? null : v.reduce((a, b) => a + b, 0) / v.length;
  });
  const umbral = maximo * FUERTE;
  let fuerte = 0;
  let tramo = 0;
  let desde = 0;
  let inicio = -1;
  let ultimo = -1;
  suave.forEach((p, i) => {
    if (p === null || p < umbral) return;
    fuerte++;
    // Hasta medio minuto por debajo sigue siendo el mismo tramo.
    if (inicio === -1 || i - ultimo > 4) inicio = i;
    ultimo = i;
    if (i - inicio + 1 > tramo) {
      tramo = i - inicio + 1;
      desde = inicio;
    }
  });

  let ondas = 0;
  let alto = -Infinity;
  let bajo = Infinity;
  let subiendo = true;
  for (const p of suave) {
    if (p === null) continue;
    if (subiendo) {
      alto = Math.max(alto, p);
      if (alto - p >= ONDA) {
        ondas++;
        subiendo = false;
        bajo = p;
      }
    } else {
      bajo = Math.min(bajo, p);
      if (p - bajo >= ONDA) {
        subiendo = true;
        alto = p;
      }
    }
  }
  const minutos = (curva.length * PASO_CURVA) / 60;
  const seguidas = ondas / (minutos / 10) >= 1.2 && ondas >= 3;
  const clase: ClaseWod =
    tramo * PASO_CURVA >= 360 ? 'seguido' : seguidas ? (fuerte * PASO_CURVA >= 180 ? 'rondas' : 'series') : fuerte * PASO_CURVA >= 180 ? 'rondas' : 'suave';
  return { clase, fuerte: fuerte * PASO_CURVA, tramo: tramo * PASO_CURVA, desde: desde * PASO_CURVA, ondas };
}

/** El pulso máximo de referencia: el más alto visto, sin fiarse de un pico suelto. */
export function pulsoDeReferencia(actividades: readonly Actividad[]): number | null {
  const picos = actividades.flatMap((a) => (a.pulsoMaximo === null ? [] : [a.pulsoMaximo])).sort((a, b) => b - a);
  return picos[Math.min(picos.length - 1, Math.floor(picos.length * 0.01))] ?? null;
}
