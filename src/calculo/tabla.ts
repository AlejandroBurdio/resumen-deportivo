import { DEPORTES } from '../datos/deportes';
import type { Actividad } from '../datos/modelo';
import { con, fechaCorta, horaCorta, km, reloj, velocidad } from '../formato';

export interface Columna {
  titulo: string;
  /** Valor por el que se ordena; null va siempre al final. */
  orden: (a: Actividad) => number | string | null;
  escribe: (a: Actividad) => string;
}

export const COLUMNAS = {
  fecha: {
    titulo: 'Fecha',
    orden: (a) => a.inicioLocal,
    escribe: (a) => `${fechaCorta(a.inicioLocal)} ${horaCorta(a.inicioLocal)}`,
  },
  nombre: { titulo: 'Nombre', orden: (a) => a.nombre, escribe: (a) => a.nombre ?? 'Actividad sin nombre' },
  deporte: { titulo: 'Deporte', orden: (a) => DEPORTES[a.deporte], escribe: (a) => DEPORTES[a.deporte] },
  distancia: { titulo: 'Distancia', orden: (a) => a.distancia, escribe: (a) => km(a.distancia, 2) },
  duracion: { titulo: 'Duración', orden: (a) => a.duracion, escribe: (a) => reloj(a.duracion) },
  velocidad: {
    titulo: 'Ritmo o velocidad',
    orden: (a) => a.velocidadMedia,
    escribe: (a) => velocidad(a.velocidadMedia, a.deporte),
  },
  pulso: { titulo: 'Pulso medio', orden: (a) => a.pulsoMedio, escribe: (a) => con(a.pulsoMedio, 'ppm') },
  subida: { titulo: 'Desnivel', orden: (a) => a.subida, escribe: (a) => con(a.subida, 'm') },
  kcal: { titulo: 'Calorías', orden: (a) => a.kcal, escribe: (a) => con(a.kcal, 'kcal') },
} as const satisfies Record<string, Columna>;
export type ClaveColumna = keyof typeof COLUMNAS;

const comparador = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

type Ordenable = number | string | null | undefined;

export function compara(a: Ordenable, b: Ordenable, descendente: boolean): number {
  const falta = (v: Ordenable) => v === null || v === undefined;
  if (falta(a) || falta(b)) return Number(falta(a)) - Number(falta(b));
  const orden = typeof a === 'number' && typeof b === 'number' ? a - b : comparador.compare(String(a), String(b));
  return descendente ? -orden : orden;
}

export function ordena(actividades: readonly Actividad[], columna: ClaveColumna, descendente: boolean): Actividad[] {
  const { orden } = COLUMNAS[columna];
  return [...actividades].sort((a, b) => compara(orden(a), orden(b), descendente));
}
