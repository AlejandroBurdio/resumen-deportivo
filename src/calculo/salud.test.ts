import { describe, expect, it } from 'vitest';
import { normalizaActividad } from '../datos/actividades';
import type { DiaSalud } from '../datos/modelo';
import { agrupaSueno, comparaEntreno, diasSeguidos, eligeNoches, media7 } from './salud';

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
const sueno = (profundo: number) => ({ profundo, ligero: 100, rem: null, despierto: 0, dormido: profundo + 100, puntuacion: null, acostado: null, levantado: null, despertares: null, estres: null, respiracion: null });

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
    expect(agrupaSueno(dias, 'semana')).toMatchObject([
      { dia: '2025-12-29', noches: 2, profundo: 20, rem: null },
      { dia: '2026-01-05', noches: 0, profundo: null },
    ]);
  });

  it('agrupa por meses y separa las noches de fin de semana y las de después de entrenar', () => {
    // 2026-01-31 es sábado: su noche es la del viernes.
    const dias = ['2026-01-30', '2026-01-31', '2026-02-01', '2026-02-02'].map((d) => dia(d, { sueno: sueno(10) }));
    expect(agrupaSueno(dias, 'mes').map((g) => [g.dia, g.noches])).toEqual([['2026-01-01', 2], ['2026-02-01', 2]]);
    const entreno = normalizaActividad({ activityId: 9, startTimeLocal: '2026-02-01', activityType: 'running' });
    const elige = (c: Parameters<typeof eligeNoches>[1]) => eligeNoches(dias, c, entreno ? [entreno] : []).map((d) => d.dia.slice(5));
    expect(elige('finde')).toEqual(['01-31', '02-01']);
    expect(elige('laborables')).toEqual(['01-30', '02-02']);
    expect(elige('entreno')).toEqual(['02-02']);
    expect(elige('descanso')).toHaveLength(3);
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
