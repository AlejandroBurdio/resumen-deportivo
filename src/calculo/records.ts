import type { ClaveDeporte } from '../datos/deportes';
import type { Actividad } from '../datos/modelo';
import { con, horasMinutos, km, velocidad } from '../formato';

export interface Record {
  titulo: string;
  valor: string;
  actividad: Actividad;
}

/** Distancia mínima, en metros, para que una velocidad media cuente como récord. */
export const MINIMO_VELOCIDAD: Partial<{ [D in ClaveDeporte]: number }> = {
  carrera: 5000,
  trail: 5000,
  ciclismo: 20_000,
  natacion: 500,
  senderismo: 5000,
};

function maximo(
  actividades: readonly Actividad[],
  valor: (a: Actividad) => number | null,
): Actividad | null {
  let mejor: Actividad | null = null;
  for (const a of actividades) {
    const v = valor(a);
    if (v !== null && v > 0 && (mejor === null || v > (valor(mejor) ?? 0))) mejor = a;
  }
  return mejor;
}

function lista(candidatos: [string, Actividad | null, (a: Actividad) => string][]): Record[] {
  return candidatos.flatMap(([titulo, a, escribe]) => (a ? [{ titulo, valor: escribe(a), actividad: a }] : []));
}

export function recordsGenerales(actividades: readonly Actividad[]): Record[] {
  return lista([
    ['Mayor distancia', maximo(actividades, (a) => a.distancia), (a) => km(a.distancia)],
    ['Mayor duración', maximo(actividades, (a) => a.duracion), (a) => horasMinutos(a.duracion)],
    ['Mayor desnivel', maximo(actividades, (a) => a.subida), (a) => con(a.subida, 'm')],
    ['Más calorías', maximo(actividades, (a) => a.kcal), (a) => con(a.kcal, 'kcal')],
    ['Pulso más alto', maximo(actividades, (a) => a.pulsoMaximo), (a) => con(a.pulsoMaximo, 'ppm')],
  ]);
}

export function recordsDeDeporte(actividades: readonly Actividad[], deporte: ClaveDeporte): Record[] {
  const suyas = actividades.filter((a) => a.deporte === deporte);
  const minimo = MINIMO_VELOCIDAD[deporte];
  const rapidas = minimo === undefined ? [] : suyas.filter((a) => (a.distancia ?? 0) >= minimo);
  return lista([
    [
      `Mejor media (desde ${km(minimo ?? 0, (minimo ?? 0) < 1000 ? 1 : 0)})`,
      maximo(rapidas, (a) => a.velocidadMedia),
      (a) => velocidad(a.velocidadMedia, deporte),
    ],
    ['Más larga', maximo(suyas, (a) => a.distancia), (a) => km(a.distancia)],
    ['Más tiempo', maximo(suyas, (a) => a.duracion), (a) => horasMinutos(a.duracion)],
    ['Más desnivel', maximo(suyas, (a) => a.subida), (a) => con(a.subida, 'm')],
  ]);
}
