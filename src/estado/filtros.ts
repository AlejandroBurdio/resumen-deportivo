import { CLAVES_DEPORTE, DEPORTES, esDeporte, type ClaveDeporte } from '../datos/deportes';
import { leeDia } from '../datos/fechas';
import type { Actividad, DiaSalud } from '../datos/modelo';

export type Rango = readonly [number | null, number | null];

export interface Filtros {
  /** null: el año más reciente con datos. */
  anio: number | 'todos' | null;
  desde: string | null;
  hasta: string | null;
  /** Vacío: todos. */
  deportes: readonly ClaveDeporte[];
  /** Kilómetros. */
  distancia: Rango;
  /** Minutos. */
  duracion: Rango;
  pulso: Rango;
  texto: string;
}

export const SIN_RANGO: Rango = [null, null];
export const SIN_FILTROS: Filtros = {
  anio: null,
  desde: null,
  hasta: null,
  deportes: [],
  distancia: SIN_RANGO,
  duracion: SIN_RANGO,
  pulso: SIN_RANGO,
  texto: '',
};

/** Qué se puede acotar: fechas dentro del año, deportes o detalles de una actividad. */
export type Grupo = 'fechas' | 'deportes' | 'detalle';

/**
 * Deja solo los filtros que tienen sentido donde se está. Los demás siguen en
 * la URL y vuelven al entrar en una página que los use.
 */
export function acota<F extends Filtros>(f: F, grupos: readonly Grupo[], deportes: readonly ClaveDeporte[]): F {
  return {
    ...f,
    ...(grupos.includes('fechas') ? {} : { desde: null, hasta: null }),
    deportes: grupos.includes('deportes') ? f.deportes.filter((d) => deportes.includes(d)) : [],
    ...(grupos.includes('detalle') ? {} : { distancia: SIN_RANGO, duracion: SIN_RANGO, pulso: SIN_RANGO, texto: '' }),
  };
}

function leeRango(valor: string | null): Rango {
  const partes = /^(\d*\.?\d*)~(\d*\.?\d*)$/.exec(valor ?? '');
  const extremo = (t: string | undefined) => (t && Number.isFinite(Number(t)) ? Number(t) : null);
  return partes ? [extremo(partes[1]), extremo(partes[2])] : SIN_RANGO;
}

const escribeRango = ([min, max]: Rango) => (min === null && max === null ? '' : `${min ?? ''}~${max ?? ''}`);

export function leeFiltros(p: URLSearchParams): Filtros {
  const anio = p.get('anio');
  return {
    anio: anio === 'todos' ? 'todos' : /^\d{4}$/.test(anio ?? '') ? Number(anio) : null,
    desde: leeDia(p.get('desde')),
    hasta: leeDia(p.get('hasta')),
    deportes: (p.get('deporte') ?? '').split(',').filter(esDeporte),
    distancia: leeRango(p.get('km')),
    duracion: leeRango(p.get('min')),
    pulso: leeRango(p.get('pulso')),
    texto: p.get('texto') ?? '',
  };
}

export function escribeFiltros(f: Filtros): URLSearchParams {
  const valores: Record<string, string> = {
    anio: f.anio === null ? '' : String(f.anio),
    desde: f.desde ?? '',
    hasta: f.hasta ?? '',
    deporte: f.deportes.join(','),
    km: escribeRango(f.distancia),
    min: escribeRango(f.duracion),
    pulso: escribeRango(f.pulso),
    texto: f.texto,
  };
  return new URLSearchParams(Object.entries(valores).filter(([, v]) => v !== ''));
}

export function cuentaActivos(f: Filtros): number {
  return escribeFiltros(f).size;
}

/** Minúsculas y sin tildes, para buscar "natacion" y encontrar "Natación". */
export function simplifica(t: string): string {
  return t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Un dato ausente no cumple ningún límite. */
function dentro(valor: number | null, [min, max]: Rango): boolean {
  if (min === null && max === null) return true;
  return valor !== null && (min === null || valor >= min) && (max === null || valor <= max);
}

export function enFechas(dia: string, f: Filtros): boolean {
  return (
    (typeof f.anio !== 'number' || dia.startsWith(`${f.anio}-`)) &&
    (f.desde === null || dia >= f.desde) &&
    (f.hasta === null || dia <= f.hasta)
  );
}

export function filtra(actividades: readonly Actividad[], f: Filtros): Actividad[] {
  const palabras = simplifica(f.texto).split(/\s+/).filter(Boolean);
  return actividades.filter((a) => {
    if (!enFechas(a.dia, f)) return false;
    if (f.deportes.length > 0 && !f.deportes.includes(a.deporte)) return false;
    if (!dentro(a.distancia === null ? null : a.distancia / 1000, f.distancia)) return false;
    if (!dentro(a.duracion === null ? null : a.duracion / 60, f.duracion)) return false;
    if (!dentro(a.pulsoMedio, f.pulso)) return false;
    if (palabras.length === 0) return true;
    const texto = simplifica(`${a.nombre ?? ''} ${DEPORTES[a.deporte]} ${a.tipo ?? ''} ${a.dia}`);
    return palabras.every((p) => texto.includes(p));
  });
}

export function aniosDe(actividades: readonly Actividad[], dias: readonly DiaSalud[]): number[] {
  const anios = new Set([...actividades, ...dias].map((x) => Number(x.dia.slice(0, 4))));
  return [...anios].sort((a, b) => b - a);
}

/** Año que se muestra si la URL no indica ninguno: el último con actividades. */
export function anioPorDefecto(actividades: readonly Actividad[], dias: readonly DiaSalud[]): number | 'todos' {
  return aniosDe(actividades, [])[0] ?? aniosDe([], dias)[0] ?? 'todos';
}

export function deportesDe(actividades: readonly Actividad[]): ClaveDeporte[] {
  const presentes = new Set(actividades.map((a) => a.deporte));
  return CLAVES_DEPORTE.filter((c) => presentes.has(c));
}

function unAnioAntes(dia: string): string {
  const previo = `${Number(dia.slice(0, 4)) - 1}${dia.slice(4)}`;
  return previo.endsWith('-02-29') ? previo.replace('-29', '-28') : previo;
}

/**
 * Mismo periodo del año anterior. Si los datos acaban a mitad de año, el
 * anterior se corta en el mismo día para comparar periodos iguales.
 */
export function filtrosAnioAnterior(f: Filtros, ultimoDia: string | undefined): Filtros | null {
  if (typeof f.anio !== 'number') return null;
  const limites = [f.hasta, ultimoDia?.startsWith(`${f.anio}-`) ? ultimoDia : null].filter((d) => d !== null);
  const hasta = limites.sort()[0];
  return {
    ...f,
    anio: f.anio - 1,
    desde: f.desde && unAnioAntes(f.desde),
    hasta: hasta === undefined ? null : unAnioAntes(hasta),
  };
}
