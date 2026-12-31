import { describe, expect, it } from 'vitest';
import { leeDia, leeFecha, sumaDias } from './fechas';

const ESPERADA = Date.UTC(2026, 0, 31, 18, 5, 9);

describe('fechas', () => {
  it.each([
    ['ISO con décimas', '2026-01-31T18:05:09.0'],
    ['ISO con Z', '2026-01-31T18:05:09Z'],
    ['ISO con desfase', '2026-01-31T19:05:09+01:00'],
    ['con espacio', '2026-01-31 18:05:09'],
    ['inglesa', 'Jan 31, 2026 6:05:09 PM'],
    ['inglesa con espacio estrecho', 'Jan 31, 2026, 6:05:09\u202fPM'],
    ['objeto', { date: 'Jan 31, 2026 6:05:09 PM' }],
    ['milisegundos', ESPERADA],
    ['segundos', ESPERADA / 1000],
    ['número como texto', String(ESPERADA)],
  ])('lee la fecha: %s', (_nombre, valor) => {
    expect(leeFecha(valor)).toBe(ESPERADA);
  });

  it('distingue las 12 de la noche y las 12 del mediodía', () => {
    expect(leeDia('Jan 1, 2026 12:00:00 AM')).toBe('2026-01-01');
    expect(leeFecha('Jan 1, 2026 12:00:00 PM')).toBe(Date.UTC(2026, 0, 1, 12));
  });

  it.each([null, undefined, '', 'ayer', '2026-02-31', 'Foo 1, 2026', NaN, 0, {}, []])('rechaza %j', (valor) => {
    expect(leeFecha(valor)).toBeNull();
  });

  it('suma días cruzando el año', () => {
    expect(sumaDias('2025-12-31', 1)).toBe('2026-01-01');
  });
});
