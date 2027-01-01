import type { Actividad } from '../datos/modelo';
import { num } from '../formato';
import { EVEREST_M } from './curiosidades';
import { rachaMasLarga, suma } from './resumen';

export interface Logro {
  clave: string;
  titulo: string;
  /** Lo que llevas, ya escrito. */
  valor: string;
  /** Niveles superados y totales. */
  nivel: number;
  niveles: number;
  /** Avance hacia el siguiente nivel, entre 0 y 1. */
  avance: number;
  /** null cuando ya se han superado todos. */
  siguiente: string | null;
}

/** Semanas de lunes a domingo con al menos `n` días de entreno. */
function semanasCon(actividades: readonly Actividad[], n: number): number {
  const semanas = new Map<number, number>();
  for (const dia of new Set(actividades.map((a) => a.dia))) {
    // El 5 de enero de 1970 fue lunes.
    const semana = Math.floor((Date.parse(dia) / 86_400_000 - 4) / 7);
    semanas.set(semana, (semanas.get(semana) ?? 0) + 1);
  }
  return [...semanas.values()].filter((d) => d >= n).length;
}

const METAS: readonly {
  clave: string;
  titulo: string;
  metas: readonly number[];
  valor: (a: readonly Actividad[]) => number | null;
  escribe: (v: number) => string;
}[] = [
  { clave: 'km', titulo: 'Devorakilómetros', metas: [100, 500, 1000, 2500, 5000], valor: (a) => suma(a, 'km'), escribe: (v) => `${num(v)} km` },
  { clave: 'horas', titulo: 'Horas de vuelo', metas: [25, 50, 100, 250, 500], valor: (a) => suma(a, 'horas'), escribe: (v) => `${num(v)} h` },
  {
    clave: 'desnivel',
    titulo: 'Everest por partes',
    metas: [1, 2, 3, 5, 10].map((n) => n * EVEREST_M),
    valor: (a) => suma(a, 'desnivel'),
    escribe: (v) => `${num(v)} m`,
  },
  { clave: 'actividades', titulo: 'Siempre a punto', metas: [25, 50, 100, 200, 300], valor: (a) => a.length, escribe: (v) => `${num(v)} ${v === 1 ? 'actividad' : 'actividades'}` },
  { clave: 'racha', titulo: 'En racha', metas: [3, 7, 14, 30, 60], valor: (a) => rachaMasLarga(a)?.dias ?? 0, escribe: (v) => `${num(v)} ${v === 1 ? 'día seguido' : 'días seguidos'}` },
  { clave: 'semanas', titulo: 'Semanas redondas', metas: [4, 12, 26, 40, 52], valor: (a) => semanasCon(a, 3), escribe: (v) => `${num(v)} ${v === 1 ? 'semana' : 'semanas'} con 3 días o más` },
  {
    clave: 'madrugador',
    titulo: 'Antes que el sol',
    metas: [5, 15, 30, 60, 100],
    valor: (a) => a.filter((x) => [4, 5, 6, 7].includes(new Date(x.inicioLocal).getUTCHours())).length,
    escribe: (v) => `${num(v)} ${v === 1 ? 'entreno' : 'entrenos'} antes de las 8`,
  },
  {
    clave: 'variedad',
    titulo: 'Todoterreno',
    metas: [2, 3, 4, 5, 6],
    valor: (a) => new Set(a.map((x) => x.deporte).filter((d) => d !== 'otros')).size,
    escribe: (v) => `${num(v)} ${v === 1 ? 'deporte' : 'deportes'}`,
  },
];

export function logros(actividades: readonly Actividad[]): Logro[] {
  return METAS.flatMap(({ clave, titulo, metas, valor, escribe }) => {
    const v = valor(actividades);
    if (v === null) return [];
    const nivel = metas.filter((m) => v >= m).length;
    const meta = metas[nivel];
    return [
      {
        clave,
        titulo,
        valor: escribe(v),
        nivel,
        niveles: metas.length,
        avance: meta === undefined ? 1 : v / meta,
        siguiente: meta === undefined ? null : escribe(meta),
      },
    ];
  });
}
