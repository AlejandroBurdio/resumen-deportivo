import { describe, expect, it } from 'vitest';
import { normalizaActividad } from '../datos/actividades';
import type { Actividad } from '../datos/modelo';
import { con, horasMinutos, num, reloj, velocidad } from '../formato';
import { recordsDeDeporte, recordsGenerales } from './records';
import { mediaMovil, mesesDe, porDiaYHora, porMesYDeporte, rachaMasLarga, suma } from './resumen';

let id = 0;
function actividad(inicio: string, extra: Record<string, unknown> = {}): Actividad {
  const a = normalizaActividad({ activityId: ++id, startTimeLocal: inicio, activityType: 'running', ...extra });
  if (!a) throw new Error('actividad no válida');
  return a;
}

describe('cálculos', () => {
  it('suma solo lo que hay y distingue "sin datos" de 0', () => {
    const sin = actividad('2026-01-01');
    expect(suma([sin], 'km')).toBeNull();
    expect(suma([sin, actividad('2026-01-02', { distance: 500_000 })], 'km')).toBe(5);
    expect(suma([actividad('2026-01-02', { elevationGain: 0 })], 'desnivel')).toBe(0);
    expect(suma([sin], 'actividades')).toBe(1);
  });

  it('encuentra la racha más larga cruzando meses y con varias actividades al día', () => {
    const dias = ['2026-01-30', '2026-01-31', '2026-01-31', '2026-02-01', '2026-02-03', '2026-02-04'];
    expect(rachaMasLarga(dias.map((d) => actividad(d)))).toEqual({ dias: 3, desde: '2026-01-30', hasta: '2026-02-01' });
    expect(rachaMasLarga([])).toBeNull();
  });

  it('agrupa por mes y por día y hora locales', () => {
    const lista = [actividad('2025-12-29T07:30:00.0', { distance: 1_000_00 }), actividad('2026-01-04T23:10:00.0')];
    expect(mesesDe(lista, 'todos')).toEqual(['2025-12', '2026-01']);
    expect(mesesDe(lista, 2026)).toHaveLength(12);
    expect(porMesYDeporte(lista, 'km', ['2025-12', '2026-01']).get('carrera')).toEqual([1, null]);
    const tabla = porDiaYHora(lista);
    expect(tabla[0]?.[7]).toBe(1);
    expect(tabla[6]?.[23]).toBe(1);
  });

  it('calcula la media móvil', () => {
    expect(mediaMovil([1, 2, 3, 10], 2)).toEqual([1, 1.5, 2.5, 6.5]);
  });

  it('saca récords sin inventar los que no tienen dato', () => {
    const corta = actividad('2026-01-01', { distance: 100_000, avgSpeed: 0.6, avgHr: 100 });
    const larga = actividad('2026-01-02', { distance: 1_000_000, avgSpeed: 0.3 });
    const generales = recordsGenerales([corta, larga]);
    expect(generales.map((r) => r.titulo)).toEqual(['Mayor distancia']);
    expect(generales[0]?.actividad).toBe(larga);
    // La corta es más rápida, pero no llega a la distancia mínima.
    expect(recordsDeDeporte([corta, larga], 'carrera')[0]?.actividad).toBe(larga);
  });
});

describe('formato', () => {
  it('escribe en español y nunca convierte la ausencia en 0', () => {
    expect(num(1234.5, 1)).toBe('1.234,5');
    expect(con(null, 'km')).toBe('sin datos');
    expect(reloj(3909)).toBe('1:05:09');
    expect(horasMinutos(3599)).toBe('1 h 00 min');
    expect(velocidad(1000 / 300, 'carrera')).toBe('5:00 min/km');
    expect(velocidad(10, 'ciclismo')).toBe('36,0 km/h');
    expect(velocidad(100 / 125, 'natacion')).toBe('2:05 min/100 m');
    expect(velocidad(0, 'carrera')).toBe('sin datos');
  });
});
