export const SEGUNDO = 1000;
export const MINUTO = 60 * SEGUNDO;
export const HORA = 60 * MINUTO;
export const DIA = 24 * HORA;

function ultimoDomingo(anio: number, mes: number): number {
  const fin = new Date(Date.UTC(anio, mes + 1, 0));
  return Date.UTC(anio, mes, fin.getUTCDate() - fin.getUTCDay(), 1);
}

/** Desfase peninsular español, calculado aquí para no depender de la zona horaria del equipo. */
export function desfaseLocal(utc: number): number {
  const anio = new Date(utc).getUTCFullYear();
  const verano = utc >= ultimoDomingo(anio, 2) && utc < ultimoDomingo(anio, 9);
  return verano ? 2 * HORA : HORA;
}

/** Convierte una hora local (ms como si fuera UTC) en un instante UTC real. */
export function localAUtc(local: number): number {
  return local - desfaseLocal(local - HORA);
}

export function utcALocal(utc: number): number {
  return utc + desfaseLocal(utc);
}

/** Medianoche (como si fuera UTC) de cada día del año. */
export function diasDelAnio(anio: number): number[] {
  const dias: number[] = [];
  for (let d = Date.UTC(anio, 0, 1); d < Date.UTC(anio + 1, 0, 1); d += DIA) dias.push(d);
  return dias;
}

/** 2026-01-31 */
export function fechaCorta(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** 2026-01-31T06:30:00.0, el formato de fecha y hora de la exportación. */
export function fechaHora(ms: number): string {
  return `${new Date(ms).toISOString().slice(0, 19)}.0`;
}
