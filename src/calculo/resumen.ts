import type { ClaveDeporte } from '../datos/deportes';
import { sumaDias } from '../datos/fechas';
import type { Actividad } from '../datos/modelo';

export const METRICAS = {
  horas: { nombre: 'Horas', unidad: 'h', decimales: 1, valor: (a: Actividad) => (a.duracion === null ? null : a.duracion / 3600) },
  km: { nombre: 'Kilómetros', unidad: 'km', decimales: 1, valor: (a: Actividad) => (a.distancia === null ? null : a.distancia / 1000) },
  actividades: { nombre: 'Actividades', unidad: '', decimales: 0, valor: () => 1 },
  desnivel: { nombre: 'Desnivel', unidad: 'm', decimales: 0, valor: (a: Actividad) => a.subida },
  kcal: { nombre: 'Calorías', unidad: 'kcal', decimales: 0, valor: (a: Actividad) => a.kcal },
} as const;
export type ClaveMetrica = keyof typeof METRICAS;
export const CLAVES_METRICA = Object.keys(METRICAS) as ClaveMetrica[];

/** Suma lo que hay; null si ninguna actividad tiene el dato. */
export function suma(actividades: readonly Actividad[], metrica: ClaveMetrica): number | null {
  let total: number | null = null;
  for (const a of actividades) {
    const v = METRICAS[metrica].valor(a);
    if (v !== null) total = (total ?? 0) + v;
  }
  return total;
}

export interface Racha {
  dias: number;
  desde: string;
  hasta: string;
}

export function rachaMasLarga(actividades: readonly Actividad[]): Racha | null {
  const rachas: Racha[] = [];
  for (const dia of [...new Set(actividades.map((a) => a.dia))].sort()) {
    const ultima = rachas.at(-1);
    if (ultima && sumaDias(ultima.hasta, 1) === dia) {
      ultima.dias++;
      ultima.hasta = dia;
    } else {
      rachas.push({ dias: 1, desde: dia, hasta: dia });
    }
  }
  return rachas.reduce<Racha | null>((mejor, r) => (mejor && mejor.dias >= r.dias ? mejor : r), null);
}

export function porDia(actividades: readonly Actividad[]): Map<string, Actividad[]> {
  return Map.groupBy(actividades, (a) => a.dia);
}

/** Meses AAAA-MM del periodo: el año entero o de la primera a la última actividad. */
export function mesesDe(actividades: readonly Actividad[], anio: number | 'todos'): string[] {
  const dias = actividades.map((a) => a.dia).sort();
  const desde = anio === 'todos' ? dias[0] : `${anio}-01`;
  const hasta = anio === 'todos' ? dias.at(-1) : `${anio}-12`;
  if (!desde || !hasta) return [];
  const meses: string[] = [];
  let [a = 0, m = 1] = desde.split('-').map(Number);
  for (let mes = desde.slice(0, 7); mes <= hasta.slice(0, 7); ) {
    meses.push(mes);
    m++;
    if (m > 12) {
      m = 1;
      a++;
    }
    mes = `${a}-${String(m).padStart(2, '0')}`;
  }
  return meses;
}

export function porMesYDeporte(
  actividades: readonly Actividad[],
  metrica: ClaveMetrica,
  meses: readonly string[],
): Map<ClaveDeporte, (number | null)[]> {
  const grupos = Map.groupBy(actividades, (a) => a.deporte);
  return new Map(
    [...grupos].map(([deporte, suyas]) => {
      const porMes = Map.groupBy(suyas, (a) => a.dia.slice(0, 7));
      return [deporte, meses.map((m) => suma(porMes.get(m) ?? [], metrica))];
    }),
  );
}

/** Actividades por día de la semana (0 = lunes) y hora local de inicio. */
export function porDiaYHora(actividades: readonly Actividad[]): number[][] {
  const tabla = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const a of actividades) {
    const f = new Date(a.inicioLocal);
    const fila = tabla[(f.getUTCDay() + 6) % 7];
    if (fila) fila[f.getUTCHours()] = (fila[f.getUTCHours()] ?? 0) + 1;
  }
  return tabla;
}

/** Media de los últimos `n` valores hasta cada posición. */
export function mediaMovil(valores: readonly number[], n: number): number[] {
  return valores.map((_, i) => {
    const ventana = valores.slice(Math.max(0, i - n + 1), i + 1);
    return ventana.reduce((a, b) => a + b, 0) / ventana.length;
  });
}
