import { describe, expect, it } from 'vitest';
import { normalizaActividad } from '../datos/actividades';
import type { Actividad } from '../datos/modelo';
import { suaviza } from '../figuras/suaviza';
import { horasPorDia, movimientosDe, papeles, titular } from './escenas';
import { ejercicioDe, figuraDe, nombreTipo } from './reparto';
import { curvaDe, estudia, GUIAS } from './wod';

let id = 0;
function actividad(tipo: string, extra: Record<string, unknown> = {}): Actividad {
  const a = normalizaActividad({
    activityId: ++id,
    startTimeLocal: '2026-03-01T08:00:00.0',
    activityType: tipo,
    duration: 3_600_000,
    ...extra,
  });
  if (!a) throw new Error('actividad no válida');
  return a;
}

describe('reparto', () => {
  it.each([
    ['walking', 'andar'],
    ['hiking', 'senderismo'],
    ['trail_running', 'trail'],
    ['treadmill_running', 'correr'],
    ['indoor_cycling', 'bici'],
    ['lap_swimming', 'nadar'],
    ['strength_training', 'fuerza'],
    ['hiit', 'hiit'],
    ['indoor_cardio', 'jacks'],
    ['indoor_rowing', 'remo'],
    ['padel', 'raqueta'],
    ['resort_skiing_snowboarding', 'esqui'],
    ['yoga', 'yoga'],
    ['boxing', 'boxeo'],
    // Lo que nadie sabe hacer sale neutro, nunca con otro deporte.
    ['rock_climbing', 'otros'],
    ['motorcycling', 'otros'],
    [null, 'otros'],
  ])('%s → %s', (tipo, figura) => {
    expect(figuraDe(tipo)).toBe(figura);
  });

  it('usa el subtipo del ejercicio cuando dice más que la categoría', () => {
    expect(ejercicioDe('CARDIO', 'JUMP_ROPE')).toMatchObject({ nombre: 'Comba', figura: 'comba', parecido: false });
    expect(ejercicioDe('DEADLIFT', 'BARBELL_DEADLIFT')).toMatchObject({ nombre: 'Peso muerto', figura: 'muerto' });
    expect(ejercicioDe('benchPress', null)).toMatchObject({ nombre: 'Press de banca', figura: 'flexiones', parecido: true });
    expect(ejercicioDe('UNKNOWN', null)).toBeNull();
    expect(ejercicioDe('ROPE_CLIMB', null)).toMatchObject({ nombre: 'Rope climb', figura: 'otros' });
  });

  it('nombra los deportes poco comunes', () => {
    expect(nombreTipo('padel')).toBe('Pádel');
    expect(nombreTipo('hang_gliding')).toBe('Hang gliding');
  });
});

describe('escenas del resumen', () => {
  it('separa fuerza, HIIT y yoga, y abre con los de gimnasio', () => {
    const lista = papeles([
      actividad('hiit'),
      actividad('strength_training', { duration: 2_400_000 }),
      actividad('yoga', { duration: 1_800_000 }),
      actividad('running', { duration: 7_200_000, distance: 1_000_000 }),
    ]);
    expect(lista.map((p) => [p.clave, p.figura])).toEqual([
      ['hiit', 'hiit'],
      ['fuerza', 'fuerza'],
      ['carrera', 'correr'],
      ['Yoga', 'yoga'],
    ]);
    expect(lista.map((p) => titular(p).titulo)).toEqual(['1 sesión de HIIT', '1 entreno de fuerza', '25 vueltas a una pista de atletismo', 'Yoga, 1 vez']);
  });

  it('junta en una sola escena los deportes sueltos que no caben', () => {
    const tipos = ['golf', 'surfing', 'padel', 'rock_climbing', 'horseback_riding', 'skating'];
    const lista = papeles(tipos.map((t) => actividad(t)));
    expect(lista).toHaveLength(5);
    expect(lista.at(-1)).toMatchObject({ clave: 'otros', nombre: 'Otros deportes', actividades: { length: 2 } });
  });

  it('cuenta los ejercicios por días y no inventa repeticiones', () => {
    const { lista, conEjercicios } = movimientosDe([
      actividad('hiit', { summarizedExerciseSets: [{ category: 'SQUAT', reps: 30, sets: 3 }, { category: 'PLANK', reps: 0, sets: 2 }] }),
      actividad('hiit', { summarizedExerciseSets: [{ category: 'SQUAT', reps: 20, sets: 2 }] }),
      actividad('hiit', { summarizedExerciseSets: [{ category: 'UNKNOWN', reps: 9 }] }),
      actividad('hiit'),
    ]);
    expect(conEjercicios).toBe(2);
    expect(lista).toMatchObject([
      { nombre: 'Sentadilla', dias: 1, reps: 50, series: 5, entrenos: [{ reps: 30, series: 3 }, { reps: 20, series: 2 }] },
      { nombre: 'Plancha', dias: 1, reps: null },
    ]);
  });

  it('reparte las horas por días del año', () => {
    const horas = horasPorDia([actividad('walking'), actividad('walking')], 2026);
    expect(horas).toHaveLength(365);
    expect(horas[59]).toBe(2);
    expect(horasPorDia([], 2024)).toHaveLength(366);
    const sierra = suaviza(horas);
    expect(Math.max(...sierra)).toBe(sierra[59]);
    expect(sierra[70]).toBe(0);
  });
});

describe('estudio de los WODs', () => {
  const MAXIMO = 190;
  const curva = (pulso: (minuto: number) => number, minutos = 30) => {
    const t = Array.from({ length: minutos * 60 }, (_, i) => i);
    const c = curvaDe(t, t.map((s) => pulso(s / 60)));
    if (!c) throw new Error('sin curva');
    return estudia(c, MAXIMO);
  };

  it('distingue cómo sube y baja el pulso', () => {
    expect(curva((m) => (m < 5 ? 110 : 172)).clase).toBe('seguido');
    expect(curva((m) => 150 + 24 * Math.sin((2 * Math.PI * m) / 3)).clase).toBe('rondas');
    expect(curva((m) => 118 + 16 * Math.sin((2 * Math.PI * m) / 3)).clase).toBe('series');
    expect(curva(() => 100).clase).toBe('suave');
  });

  it('en fuerza separa los días por lo que sube el pulso, de más a menos duro', () => {
    const tipo = (pulso: (minuto: number) => number) => GUIAS.fuerza.tipoDe(curva(pulso));
    expect(tipo((m) => (m < 5 ? 110 : 165))).toBe(0);
    expect(tipo((m) => (m < 10 ? 142 : 110))).toBe(1);
    expect(tipo((m) => (m < 2 ? 142 : 110))).toBe(2);
    expect(tipo(() => 110)).toBe(3);
  });

  it('no opina sin pulso suficiente', () => {
    expect(curvaDe([0, 1, 2], [null, null, null])).toBeNull();
  });
});
