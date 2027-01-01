import type { ClaveDeporte } from './datos/deportes';

export const SIN_DATOS = 'sin datos';

const formatos = new Map<number, Intl.NumberFormat>();

export function num(valor: number | null | undefined, decimales = 0): string {
  if (valor === null || valor === undefined) return SIN_DATOS;
  let f = formatos.get(decimales);
  if (!f) {
    f = new Intl.NumberFormat('es-ES', {
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
      useGrouping: 'always',
    });
    formatos.set(decimales, f);
  }
  return f.format(valor);
}

export function con(valor: number | null | undefined, unidad: string, decimales = 0): string {
  return valor === null || valor === undefined ? SIN_DATOS : `${num(valor, decimales)} ${unidad}`;
}

export const km = (metros: number | null, decimales = 1) =>
  con(metros === null ? null : metros / 1000, 'km', decimales);

const dos = (n: number) => String(n).padStart(2, '0');

/** 1:05:09, o 45:09 si no llega a la hora. */
export function reloj(segundos: number | null): string {
  if (segundos === null) return SIN_DATOS;
  const s = Math.round(segundos);
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h > 0 ? `${h}:${dos(m)}:${dos(s % 60)}` : `${m}:${dos(s % 60)}`;
}

/** 7 h 05 min */
export function horasMinutos(segundos: number | null): string {
  if (segundos === null) return SIN_DATOS;
  const m = Math.round(segundos / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${dos(m % 60)} min`;
}

export type ModoVelocidad = 'ritmo' | 'ritmo100' | 'velocidad';

export function modoVelocidad(deporte: ClaveDeporte): ModoVelocidad {
  if (deporte === 'natacion') return 'ritmo100';
  return deporte === 'ciclismo' || deporte === 'otros' ? 'velocidad' : 'ritmo';
}

export const UNIDAD_VELOCIDAD: Record<ModoVelocidad, string> = {
  ritmo: 'min/km',
  ritmo100: 'min/100 m',
  velocidad: 'km/h',
};

/** Valor numérico en la unidad del deporte: segundos por tramo o km/h. */
export function valorVelocidad(ms: number, modo: ModoVelocidad): number {
  return modo === 'velocidad' ? ms * 3.6 : (modo === 'ritmo' ? 1000 : 100) / ms;
}

export function escribeVelocidad(valor: number, modo: ModoVelocidad): string {
  return `${modo === 'velocidad' ? num(valor, 1) : reloj(valor)} ${UNIDAD_VELOCIDAD[modo]}`;
}

export function velocidad(ms: number | null, deporte: ClaveDeporte): string {
  if (ms === null || ms <= 0) return SIN_DATOS;
  const modo = modoVelocidad(deporte);
  return escribeVelocidad(valorVelocidad(ms, modo), modo);
}

// Las fechas locales se guardan como si fueran UTC, así que se escriben en UTC.
const fecha = (opciones: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', ...opciones });
const LARGA = fecha({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const DIA_MES = fecha({ day: 'numeric', month: 'long' });
const CORTA = fecha({ day: '2-digit', month: '2-digit', year: 'numeric' });
const HORA = fecha({ hour: '2-digit', minute: '2-digit' });

export const fechaLarga = (ms: number) => LARGA.format(ms);
export const diaMes = (dia: string) => DIA_MES.format(Date.parse(dia));
export const fechaCorta = (ms: number) => CORTA.format(ms);
export const horaCorta = (ms: number) => HORA.format(ms);

export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'] as const;
export const NOMBRES_MES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;
export const DIAS_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const;
