import { useSyncExternalStore } from 'react';
import type { Quien } from '../figuras/teatro';
import { sinMovimiento } from './movimiento';

export type Elenco = 'alternan' | Quien;
export interface Ajustes {
  elenco: Elenco;
  quietas: boolean;
}

const CLAVE = 'figuras';
const oyentes = new Set<() => void>();
let actual: Ajustes | null = null;

/** Se recuerda quién sale y si se mueve; como el tema, no dice nada de la persona. */
function lee(): Ajustes {
  if (actual) return actual;
  actual = { elenco: 'alternan', quietas: sinMovimiento() };
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Ajustes>;
    if (guardado.elenco === 'chico' || guardado.elenco === 'chica') actual.elenco = guardado.elenco;
    if (guardado.quietas === true) actual.quietas = true;
  } catch {
    // Almacenamiento bloqueado o ilegible: valores de partida.
  }
  return actual;
}

export function cambiaAjustes(cambio: Partial<Ajustes>): void {
  actual = { ...lee(), ...cambio };
  try {
    localStorage.setItem(CLAVE, JSON.stringify(actual));
  } catch {
    // El cambio vale para esta visita.
  }
  oyentes.forEach((o) => {
    o();
  });
}

export function useAjustes(): Ajustes {
  return useSyncExternalStore((o) => {
    oyentes.add(o);
    return () => oyentes.delete(o);
  }, lee);
}

/** Quién sale en la escena número `i`. */
export const quienSale = (elenco: Elenco, i: number): Quien => (elenco === 'alternan' ? (i % 2 === 0 ? 'chico' : 'chica') : elenco);
