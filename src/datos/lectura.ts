/** Acceso seguro a JSON de estructura desconocida: lo que no encaja se convierte en null. */
export type Registro = Record<string, unknown>;

export function esRegistro(valor: unknown): valor is Registro {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export function lista(valor: unknown): unknown[] {
  return Array.isArray(valor) ? (valor as unknown[]) : [];
}

export function registros(valor: unknown): Registro[] {
  return lista(valor).filter(esRegistro);
}

export function numero(valor: unknown): number | null {
  if (typeof valor === 'string' && valor.trim() !== '') return numero(Number(valor));
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

/** Para medidas en las que 0 significa que no se midió. */
export function positivo(valor: unknown): number | null {
  const n = numero(valor);
  return n !== null && n > 0 ? n : null;
}

/** Para medidas en las que los negativos son códigos de "sin medida". */
export function noNegativo(valor: unknown): number | null {
  const n = numero(valor);
  return n !== null && n >= 0 ? n : null;
}

export function texto(valor: unknown): string | null {
  if (typeof valor === 'number') return String(valor);
  return typeof valor === 'string' && valor.trim() !== '' ? valor.trim() : null;
}
