import { describe, expect, it } from 'vitest';
import { cmAMetros, kjAKcal, msASegundos, velocidadAMs, velocidadCuadra } from './unidades';

describe('unidades', () => {
  it('convierte las unidades de summarizedActivities', () => {
    expect(cmAMetros(1_000_000)).toBe(10_000);
    expect(msASegundos(3_600_000)).toBe(3600);
    expect(velocidadAMs(0.2778)).toBeCloseTo(2.778);
    expect(kjAKcal(4190)).toBeCloseTo(1000);
  });

  it('comprueba que distancia y duración cuadran con la velocidad', () => {
    expect(velocidadCuadra(10_000, 3600, 2.78)).toBe(true);
    expect(velocidadCuadra(10_000, 3600, 27.8)).toBe(false);
    expect(velocidadCuadra(null, 3600, 2.78)).toBeNull();
    expect(velocidadCuadra(10_000, 0, 2.78)).toBeNull();
  });
});
