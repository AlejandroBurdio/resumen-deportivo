import { describe, expect, it } from 'vitest';
import { normalizaActividad } from '../datos/actividades';
import { aCsv } from './csv';
import { masCercano, proyecta, trazoSvg } from './recorrido';
import { ordena } from './tabla';

function actividad(id: number, extra: Record<string, unknown> = {}) {
  const a = normalizaActividad({ activityId: id, startTimeLocal: `2026-01-0${id}T08:05:00.0`, ...extra });
  if (!a) throw new Error('actividad no válida');
  return a;
}

describe('tabla y CSV', () => {
  it('ordena en ambos sentidos con los datos ausentes al final', () => {
    const lista = [actividad(1), actividad(2, { distance: 300_000 }), actividad(3, { distance: 500_000 })];
    expect(ordena(lista, 'distancia', false).map((a) => a.id)).toEqual(['2', '3', '1']);
    expect(ordena(lista, 'distancia', true).map((a) => a.id)).toEqual(['3', '2', '1']);
  });

  it('exporta para Excel en español y neutraliza las fórmulas', () => {
    const csv = aCsv([actividad(1, { name: '=HYPERLINK("x";"y")', distance: 512_345, activityType: 'running' })]);
    const [cabecera, fila] = csv.split('\r\n');
    expect(cabecera?.startsWith('\uFEFFid;fecha;hora;nombre')).toBe(true);
    expect(fila).toBe(`1;2026-01-01;08:05:00;"'=HYPERLINK(""x"";""y"")";Carrera;running;5,123;;;;;;;;`);
  });
});

describe('recorrido', () => {
  it('conserva las proporciones, pone el norte arriba y corta en los huecos', () => {
    const t = proyecta([60, null, 60.01, 60.01], [10, 10, 10, 10.02]);
    // A 60° de latitud, un grado de longitud mide la mitad.
    expect(t?.ancho).toBeCloseTo(t?.alto ?? 0, 0);
    expect(t?.puntos[0]?.[1]).toBeGreaterThan(t?.puntos[2]?.[1] ?? 0);
    expect(trazoSvg(t?.puntos ?? []).match(/M/g)).toHaveLength(2);
    expect(proyecta([null, 0], [null, 0])).toBeNull();
  });

  it('encuentra la muestra más cercana', () => {
    expect([-5, 4, 6, 14, 16, 99].map((v) => masCercano([0, 10, 20], v))).toEqual([0, 0, 1, 1, 2, 2]);
  });
});
