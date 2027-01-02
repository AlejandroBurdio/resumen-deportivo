import { Azar } from './azar.ts';
import type { Sesion } from './simulacion.ts';

const EJERCICIOS = [
  ['SQUAT'],
  ['DEADLIFT', 'BARBELL_DEADLIFT'],
  ['CARDIO', 'JUMP_ROPE'],
  ['PULL_UP'],
  ['PUSH_UP'],
  ['SIT_UP'],
  ['CARDIO', 'JUMPING_JACKS'],
  ['LUNGE'],
  ['BENCH_PRESS'],
  ['SHOULDER_PRESS'],
] as const;

/** Lo que cuenta el reloj en el gimnasio. Como el de verdad, a veces no reconoce nada. */
export function ejerciciosDe(sesion: Sesion): object {
  const { tipo } = sesion.entreno.deporte;
  if (tipo !== 'hiit' && tipo !== 'strength_training') return {};
  // Azar propio: añadir ejercicios no cambia el resto de la simulación.
  const azar = new Azar(sesion.entreno.inicio / 1000, 77);
  const vistos = new Set<number>();
  // Los primeros de la lista salen más.
  for (let i = azar.entero(1, 4); i > 0; i--) vistos.add(Math.floor(azar.uno() * azar.uno() * EJERCICIOS.length));
  const conjuntos = [...vistos].map((i) => {
    const [category, subCategory] = EJERCICIOS[i] ?? ['SQUAT'];
    const sets = azar.entero(3, 6);
    return { category, subCategory, reps: sets * azar.entero(5, 20), volume: 0, duration: sets * 42_000, sets };
  });
  if (azar.ocurre(0.25)) conjuntos.push({ category: 'UNKNOWN' as 'SQUAT', subCategory: undefined, reps: 0, volume: 0, duration: 60_000, sets: 1 });
  const sumar = (k: 'sets' | 'reps') => conjuntos.reduce((s, c) => s + c[k], 0);
  return { activeSets: sumar('sets'), totalSets: sumar('sets') * 2, totalReps: sumar('reps'), summarizedExerciseSets: conjuntos };
}
