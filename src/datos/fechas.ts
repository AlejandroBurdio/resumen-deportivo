import { esRegistro } from './lectura';

export const DIA_MS = 86_400_000;

const MESES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function construye(a: number, mes: number, d: number, h = 0, min = 0, s = 0): number | null {
  const ms = Date.UTC(a, mes, d, h, min, s);
  const f = new Date(ms);
  // Rechaza fechas imposibles, como el 31 de febrero, en vez de desplazarlas.
  return f.getUTCMonth() === mes && f.getUTCDate() === d && h < 24 && min < 60 && s < 60 ? ms : null;
}

/**
 * Lee una fecha en cualquiera de los formatos vistos en exportaciones y devuelve ms.
 * Si el texto no indica zona, se interpreta como UTC: así una hora local conserva su día.
 */
export function leeFecha(valor: unknown): number | null {
  if (esRegistro(valor)) return leeFecha(valor.date);
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor) || valor <= 0) return null;
    return valor < 1e11 ? valor * 1000 : valor;
  }
  if (typeof valor !== 'string') return null;
  const t = valor.trim();
  if (/^\d{9,14}(\.\d+)?$/.test(t)) return leeFecha(Number(t));

  // 2026-01-31, 2026-01-31T06:30:00.0, 2026-01-31 06:30:00, con o sin zona.
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/.exec(t);
  if (iso) {
    const [, a, m, d, h, min, s, zona] = iso;
    const ms = construye(Number(a), Number(m) - 1, Number(d), Number(h ?? 0), Number(min ?? 0), Number(s ?? 0));
    if (ms === null || !zona || zona === 'Z') return ms;
    const minutos = Number(zona.slice(1, 3)) * 60 + Number(zona.slice(-2));
    return ms - (zona.startsWith('-') ? -1 : 1) * minutos * 60_000;
  }

  // Jan 31, 2026 6:30:00 AM (algunas exportaciones usan un espacio estrecho antes de AM/PM).
  const ingles = /^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})(?:,? (\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)?)?$/i.exec(t);
  if (ingles) {
    const [, mes = '', d, a, h, min, s, ampm] = ingles;
    let hora = Number(h ?? 0);
    if (ampm) hora = (hora % 12) + (ampm.toUpperCase() === 'PM' ? 12 : 0);
    const indice = MESES.indexOf(mes.toLowerCase());
    return indice < 0 ? null : construye(Number(a), indice, Number(d), hora, Number(min ?? 0), Number(s ?? 0));
  }
  return null;
}

/** AAAA-MM-DD de unos ms que representan una hora local. */
export function diaDe(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function leeDia(valor: unknown): string | null {
  const ms = leeFecha(valor);
  return ms === null ? null : diaDe(ms);
}

export function sumaDias(dia: string, n: number): string {
  return diaDe(Date.parse(dia) + n * DIA_MS);
}
