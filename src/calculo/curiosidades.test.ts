import { describe, expect, it } from 'vitest';
import { normalizaActividad } from '../datos/actividades';
import type { Actividad } from '../datos/modelo';
import { curiosidades, enDias, enMaratones, enMontanas } from './curiosidades';
import { logros } from './logros';
import { silueta } from './recorrido';
import { acumulado, diasDelMes, limitesMes, mesUnico, porMesYDeporte } from './resumen';

let id = 0;
function actividad(inicio: string, extra: Record<string, unknown> = {}): Actividad {
  const a = normalizaActividad({ activityId: ++id, startTimeLocal: inicio, activityType: 'running', ...extra });
  if (!a) throw new Error('actividad no válida');
  return a;
}

describe('curiosidades', () => {
  it('compara solo cuando se llega a la referencia', () => {
    expect(enDias(23)).toBeNull();
    expect(enDias(25)).toBe('1 día y 1 hora');
    expect(enDias(263)).toBe('10 días y 23 horas');
    expect(enMaratones(42)).toBeNull();
    expect(enMaratones(42.2)).toBe('1 maratón');
    expect(enMontanas(null)).toBeNull();
    expect(enMontanas(3000)).toBeNull();
    expect(enMontanas(7430)).toBe('2 veces la altura del Teide');
    expect(enMontanas(8849 * 4.5)).toBe('4,5 veces la altura del Everest');
  });

  it('no dice nada sin datos', () => {
    expect(curiosidades([], true)).toEqual([]);
    expect(curiosidades([actividad('2026-01-01')], true)).toEqual([]);
  });

  it('encuentra el mes, el día y la hora preferidos', () => {
    const lista = ['2026-03-02', '2026-03-09', '2026-03-16', '2026-04-06', '2026-04-08'].map((d) =>
      actividad(`${d}T19:00:00.0`, { duration: 3_600_000 }),
    );
    const c = curiosidades(lista, true);
    expect(c.find((x) => x.clave === 'mes')).toMatchObject({ titulo: 'Marzo', mes: 2 });
    expect(c.find((x) => x.clave === 'dia')?.texto).toContain('80 %');
    expect(c.find((x) => x.clave === 'hora')?.titulo).toBe('De tardes');
    expect(curiosidades(lista, false).some((x) => x.clave === 'mes')).toBe(false);
  });
});

describe('logros', () => {
  it('cuenta niveles y avance, y omite lo que no tiene datos', () => {
    const lista = [actividad('2026-01-01T07:00:00.0', { distance: 15_000_000 })];
    const l = logros(lista);
    expect(l.find((x) => x.clave === 'km')).toMatchObject({ nivel: 1, avance: 0.3, siguiente: '500 km' });
    expect(l.find((x) => x.clave === 'horas')).toBeUndefined();
    expect(l.find((x) => x.clave === 'madrugador')?.valor).toBe('1 entreno antes de las 8');
  });
  it('agrupa las semanas de lunes a domingo', () => {
    const semanas = (dias: string[]) => logros(dias.map((d) => actividad(d))).find((x) => x.clave === 'semanas')?.valor;
    expect(semanas(['2026-01-05', '2026-01-07', '2026-01-11'])).toMatch(/^1 semana /);
    expect(semanas(['2026-01-04', '2026-01-05', '2026-01-07'])).toMatch(/^0 semanas/);
  });
});

describe('periodos', () => {
  it('acumula por día hasta la última actividad', () => {
    const lista = [actividad('2026-01-02', { distance: 500_000 }), actividad('2026-01-04', { distance: 100_000 })];
    expect(acumulado(lista, 'km', 2026)).toEqual([0, 5, 5, 6]);
    expect(acumulado(lista, 'km', 2025)).toEqual([]);
  });
  it('reconoce un mes y lo divide en días', () => {
    expect(mesUnico('2026-02-01', '2026-02-28')).toBe('2026-02');
    expect(mesUnico('2026-02-01', null)).toBeNull();
    expect(limitesMes('2028-02')).toEqual({ desde: '2028-02-01', hasta: '2028-02-29' });
    const dias = diasDelMes('2026-02');
    expect(dias).toHaveLength(28);
    const valores = porMesYDeporte([actividad('2026-02-03', { distance: 500_000 })], 'km', dias).get('carrera');
    expect(valores?.[2]).toBe(5);
    expect(valores?.[3]).toBeNull();
  });
});

it('la silueta cabe centrada en su cuadro y respeta los huecos', () => {
  const s = silueta([40, 40.01, null, 40.02], [-3, -3, null, -3]);
  expect(s).toEqual([[50, 100], [50, 50], null, [50, 0], [50, 0]].map((p) => p && p.map((n) => expect.closeTo(n, 3) as number)));
  expect(silueta([null], [null])).toBeNull();
});
