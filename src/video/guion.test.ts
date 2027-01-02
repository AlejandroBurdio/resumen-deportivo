import { describe, expect, it } from 'vitest';
import { normalizaActividad } from '../datos/actividades';
import type { Actividad } from '../datos/modelo';
import { creaGuion, duracion, ESCENAS, escenaEn, inicioDe, marcasDe, type ClaveEscena, type Entrada } from './guion';

let id = 0;
function actividad(dia: string, extra: Record<string, unknown> = {}): Actividad {
  const a = normalizaActividad({ activityId: ++id, startTimeLocal: dia, activityType: 'running', ...extra });
  if (!a) throw new Error('actividad no válida');
  return a;
}
const todas = new Set(Object.keys(ESCENAS) as ClaveEscena[]);
const guion = (actividades: Actividad[], extra: Partial<Entrada> = {}) =>
  creaGuion({ anio: 2026, actividades, dias: [], siluetas: [], nombre: '', esDemo: false, elegidas: todas, ...extra });
const claves = (g: ReturnType<typeof guion>) => g.escenas.map((e) => e.clave);

describe('guion del vídeo', () => {
  it('omite las escenas sin datos en vez de enseñar ceros', () => {
    const g = guion([actividad('2026-01-01')]);
    expect(claves(g)).toEqual(['portada', 'cierre']);
    expect(g.escenas.at(-1)).toMatchObject({ filas: [{ titulo: 'Actividades', valor: '1' }] });
  });

  it('cuenta el año y nunca incluye el nombre de las actividades', () => {
    const lista = ['2026-01-01', '2026-01-02', '2026-02-10', '2026-03-10', '2026-03-17'].map((d) =>
      actividad(`${d}T08:00:00.0`, { name: 'Casa de Ana', distance: 1_000_000, duration: 3_600_000, elevationGain: 10_000 }),
    );
    const g = guion(lista, { nombre: '  Ana  ' });
    expect(claves(g)).toEqual(['portada', 'horas', 'deportes', 'km', 'meses', 'records', 'constancia', 'cierre']);
    expect(g.titular).toBe('El año de Ana');
    expect(JSON.stringify(g)).not.toContain('Casa');
  });

  it('separa los ejercicios de los entrenos y los atletas se turnan', () => {
    const wod = actividad('2026-03-10T08:00:00.0', {
      activityType: 'hiit',
      duration: 7_200_000,
      summarizedExerciseSets: [
        { category: 'SQUAT', reps: 50, sets: 5 },
        { category: 'CARDIO', subCategory: 'JUMP_ROPE', reps: 200, sets: 2 },
      ],
    });
    const g = guion([wod]);
    expect(g.escenas.filter((e) => e.clave === 'gimnasio' || e.clave === 'ejercicios')).toMatchObject([
      { nombre: 'HIIT', mes: 2, discos: [{ mes: 2, duracion: 7200 }], quien: 'chico' },
      {
        movimientos: [
          { nombre: 'Comba', figura: 'comba', dato: '1 día, 200 repeticiones', quien: 'chica' },
          { nombre: 'Sentadilla', figura: 'sentadilla', quien: 'chico' },
        ],
      },
    ]);
    expect(g.escenas[0]).toMatchObject({ reparto: 'dos', figuras: ['comba'] });
    const sola = guion([wod], { elenco: 'chica' });
    expect(sola.escenas[0]).toMatchObject({ reparto: 'chica' });
  });

  it('respeta las escenas elegidas', () => {
    expect(claves(guion([actividad('2026-01-01')], { elegidas: new Set(['cierre']) }))).toEqual(['cierre']);
  });

  it('encuentra la escena de cada instante', () => {
    const g = guion([actividad('2026-01-01')]);
    expect(escenaEn(g, 0)).toEqual({ indice: 0, local: 0 });
    expect(escenaEn(g, inicioDe(g, 1))).toEqual({ indice: 1, local: 0 });
    expect(escenaEn(g, duracion(g) + 9)).toEqual({ indice: 1, local: g.escenas[1]?.segundos });
  });

  it('coloca cada día en su sitio del año', () => {
    const [m] = marcasDe([actividad('2026-07-02', { duration: 60_000 })], 2026);
    expect(m?.fraccion).toBeCloseTo(0.5, 2);
    expect(m?.largo).toBe(1);
  });
});
