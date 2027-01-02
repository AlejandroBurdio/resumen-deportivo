import { describe, expect, it } from 'vitest';
import { normalizaActividad } from '../datos/actividades';
import type { Actividad } from '../datos/modelo';
import { acota, filtra, filtrosAnioAnterior, SIN_FILTROS } from './filtros';
import { escribeRuta, FILTROS_DE, leeRuta } from './ruta';

function actividad(dia: string, extra: Record<string, unknown> = {}): Actividad {
  const a = normalizaActividad({
    activityId: dia,
    startTimeLocal: `${dia}T08:00:00.0`,
    activityType: 'running',
    name: 'Rodaje',
    distance: 1_000_000,
    duration: 3_600_000,
    avgHr: 150,
    ...extra,
  });
  if (!a) throw new Error('actividad no válida');
  return a;
}

describe('filtros', () => {
  it('se guardan en la URL y se recuperan igual', () => {
    const filtros = {
      ...SIN_FILTROS,
      anio: 2026,
      desde: '2026-02-01',
      deportes: ['carrera', 'trail'] as const,
      distancia: [5, null] as const,
      pulso: [120, 150.5] as const,
      texto: 'río & <b>',
    };
    const ruta = leeRuta(escribeRuta('graficas', null, filtros));
    expect(ruta.vista).toBe('graficas');
    expect(ruta.filtros).toEqual(filtros);
    expect(escribeRuta('resumen', null, SIN_FILTROS)).toBe('#/resumen');
    expect(leeRuta('#/actividad/12').actividad).toBe('12');
  });

  it('ignora valores inválidos de la URL', () => {
    expect(leeRuta('#/nada?anio=x&deporte=toString,foo&km=a~b&desde=2026-99-99').filtros).toEqual(SIN_FILTROS);
  });

  it('aplica cada filtro y excluye los datos ausentes solo si se filtra por ellos', () => {
    const lista = [
      actividad('2026-03-01'),
      actividad('2026-04-01', { activityType: 'cycling', name: 'Vuelta al río', distance: 4_000_000 }),
      actividad('2025-05-01', { avgHr: undefined }),
    ];
    const dias = (f: Partial<typeof SIN_FILTROS>) => filtra(lista, { ...SIN_FILTROS, ...f }).map((a) => a.dia);
    expect(dias({})).toHaveLength(3);
    expect(dias({ anio: 2026 })).toEqual(['2026-03-01', '2026-04-01']);
    expect(dias({ desde: '2026-04-01' })).toEqual(['2026-04-01']);
    expect(dias({ deportes: ['ciclismo'] })).toEqual(['2026-04-01']);
    expect(dias({ distancia: [null, 10] })).toEqual(['2026-03-01', '2025-05-01']);
    expect(dias({ duracion: [61, null] })).toEqual([]);
    expect(dias({ pulso: [100, null] })).toEqual(['2026-03-01', '2026-04-01']);
    expect(dias({ texto: 'RIO vuelta' })).toEqual(['2026-04-01']);
  });

  it('en cada página cuentan solo los filtros que tienen sentido', () => {
    const f = { ...SIN_FILTROS, anio: 2026, desde: '2026-03-01', deportes: ['fuerza', 'carrera'] as const, texto: 'rodaje' };
    expect(acota(f, FILTROS_DE.salud, ['fuerza', 'carrera'])).toEqual({ ...SIN_FILTROS, anio: 2026, desde: '2026-03-01' });
    expect(acota(f, FILTROS_DE.historia, ['fuerza', 'carrera'])).toMatchObject({ desde: null, deportes: ['fuerza', 'carrera'], texto: '' });
    expect(acota(f, FILTROS_DE.rutas, ['carrera'])).toMatchObject({ deportes: ['carrera'] });
    expect(acota(f, FILTROS_DE.actividades, ['fuerza', 'carrera'])).toEqual(f);
  });

  it('compara con el mismo periodo del año anterior', () => {
    const f = { ...SIN_FILTROS, anio: 2024, desde: '2024-02-29' };
    expect(filtrosAnioAnterior(f, '2024-06-30')).toMatchObject({ anio: 2023, desde: '2023-02-28', hasta: '2023-06-30' });
    expect(filtrosAnioAnterior({ ...SIN_FILTROS, anio: 2023 }, '2024-06-30')).toMatchObject({ anio: 2022, hasta: null });
    expect(filtrosAnioAnterior({ ...SIN_FILTROS, anio: 'todos' }, undefined)).toBeNull();
  });
});
