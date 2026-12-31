import { describe, expect, it } from 'vitest';
import { normalizaActividad } from '../datos/actividades';
import type { DiaSalud } from '../datos/modelo';
import { colecciones, columnasDe, principal, textoCelda } from './explorador';
import { agrupaSueno, comparaEntreno, diasSeguidos, media7 } from './salud';

const dia = (d: string, extra: Partial<DiaSalud> = {}): DiaSalud => ({
  dia: d,
  pasos: null,
  pulsoReposo: null,
  kcal: null,
  estres: null,
  bateriaMaxima: null,
  bateriaMinima: null,
  hrv: null,
  sueno: null,
  ...extra,
});
const sueno = (profundo: number) => ({ profundo, ligero: 100, rem: null, despierto: 0, dormido: profundo + 100, puntuacion: null });

describe('salud', () => {
  it('rellena los días que faltan con huecos, no con ceros', () => {
    const dias = diasSeguidos([dia('2026-02-27', { pasos: 5 }), dia('2026-03-02', { pasos: 7 })]);
    expect(dias.map((d) => d.pasos)).toEqual([5, null, null, 7]);
  });

  it('la media de 7 días exige al menos 3 datos', () => {
    expect(media7([1, null, 2, 3])).toEqual([null, null, null, 2]);
    expect(media7([10, 1, 1, 1, 1, 1, 1, 1]).at(-1)).toBe(1);
  });

  it('agrupa el sueño por semanas de lunes a domingo e ignora las noches sin datos', () => {
    // 2026-01-04 es domingo.
    const dias = [dia('2026-01-03', { sueno: sueno(10) }), dia('2026-01-04', { sueno: sueno(30) }), dia('2026-01-05')];
    expect(agrupaSueno(dias, true)).toMatchObject([
      { dia: '2025-12-29', noches: 2, profundo: 20, rem: null },
      { dia: '2026-01-05', noches: 0, profundo: null },
    ]);
  });

  it('compara días con y sin entreno, con la noche siguiente para el sueño', () => {
    const actividad = (d: string, tipo: string) => {
      const a = normalizaActividad({ activityId: d, startTimeLocal: d, activityType: tipo });
      if (!a) throw new Error('actividad no válida');
      return a;
    };
    const carrera = actividad('2026-01-01', 'running');
    const bici = actividad('2026-01-02', 'cycling');
    const dias = [
      dia('2026-01-01', { pasos: 100, sueno: sueno(1) }),
      dia('2026-01-02', { pasos: 50, sueno: sueno(2) }),
      dia('2026-01-03', { pasos: 10, sueno: sueno(3) }),
    ];
    const r = comparaEntreno(dias, dias, [carrera], [carrera, bici]);
    expect(r.find((c) => c.clave === 'pasos')).toMatchObject({ con: { media: 100, dias: 1 }, sin: { media: 10, dias: 1 } });
    expect(r.find((c) => c.clave === 'dormido')).toMatchObject({ con: { media: 102, dias: 1 }, sin: { media: null, dias: 0 } });
  });
});

describe('explorador', () => {
  it('encuentra las listas a cualquier nivel y elige la principal', () => {
    const c = colecciones([{ a: [{ x: 1 }, { x: 2, y: { z: [{ w: 1 }] } }] }]);
    expect(c.map((e) => [e.camino, e.filas.length])).toEqual([['', 1], ['a', 2], ['a.y.z', 1]]);
    expect(principal(c)?.camino).toBe('a');
    expect(columnasDe(c[1]?.filas ?? [])).toEqual(['x', 'y']);
  });

  it('no elige el envoltorio aunque solo haya un registro', () => {
    expect(principal(colecciones([{ lista: [{ x: 1 }] }]))?.camino).toBe('lista');
    expect(principal(colecciones([{ x: 1, lista: [{ y: 1 }] }]))?.camino).toBe('');
  });

  it('admite cualquier JSON', () => {
    expect(principal(colecciones({ a: 1 }))?.filas).toEqual([{ a: 1 }]);
    expect(principal(colecciones([1, 'b']))?.filas).toEqual([{ valor: 1 }, { valor: 'b' }]);
    expect(principal(colecciones('solo'))?.filas).toEqual([{ valor: 'solo' }]);
    expect(principal(colecciones([]))).toBeUndefined();
    expect(textoCelda(0)).toBe('0');
    expect(textoCelda(null)).toBeNull();
  });
});
