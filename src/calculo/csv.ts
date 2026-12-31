import { DEPORTES } from '../datos/deportes';
import type { Actividad } from '../datos/modelo';

type Celda = string | number | null;

/** Unidades fijas y sin formato, para poder calcular con el fichero. */
const CAMPOS: [string, (a: Actividad) => Celda][] = [
  ['id', (a) => a.id],
  ['fecha', (a) => a.dia],
  ['hora', (a) => new Date(a.inicioLocal).toISOString().slice(11, 19)],
  ['nombre', (a) => a.nombre],
  ['deporte', (a) => DEPORTES[a.deporte]],
  ['tipo', (a) => a.tipo],
  ['distancia_km', (a) => a.distancia && a.distancia / 1000],
  ['duracion_min', (a) => a.duracion && a.duracion / 60],
  ['movimiento_min', (a) => a.movimiento && a.movimiento / 60],
  ['velocidad_media_kmh', (a) => a.velocidadMedia && a.velocidadMedia * 3.6],
  ['velocidad_maxima_kmh', (a) => a.velocidadMaxima && a.velocidadMaxima * 3.6],
  ['pulso_medio', (a) => a.pulsoMedio],
  ['pulso_maximo', (a) => a.pulsoMaximo],
  ['desnivel_m', (a) => a.subida],
  ['calorias_kcal', (a) => a.kcal],
];

function celda(valor: Celda): string {
  if (valor === null) return '';
  if (typeof valor === 'number') return String(Math.round(valor * 1000) / 1000).replace('.', ',');
  // Un texto que empiece así se ejecutaría como fórmula al abrirlo en una hoja de cálculo.
  const seguro = /^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor;
  return /[;"\r\n]/.test(seguro) ? `"${seguro.replaceAll('"', '""')}"` : seguro;
}

/** CSV con punto y coma, coma decimal y BOM: el formato que espera Excel en español. */
export function aCsv(actividades: readonly Actividad[]): string {
  const filas = [CAMPOS.map(([nombre]) => nombre), ...actividades.map((a) => CAMPOS.map(([, lee]) => celda(lee(a))))];
  return `\uFEFF${filas.map((f) => f.join(';')).join('\r\n')}\r\n`;
}
