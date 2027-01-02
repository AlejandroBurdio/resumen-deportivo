import { useSyncExternalStore } from 'react';
import type { Datos } from '../datos/modelo';
import type { Quien } from '../figuras/teatro';
import { sinMovimiento } from './movimiento';

export type Elenco = 'alternan' | Quien;
/** «perfil»: la figura que corresponde al sexo que dice la exportación. */
export type Eleccion = 'perfil' | Elenco;
export interface Ajustes {
  eleccion: Eleccion;
  quietas: boolean;
  /** Quién sale de verdad, ya resuelto. */
  elenco: Elenco;
}

const CLAVE = 'atletas';
const oyentes = new Set<() => void>();
let actual: Ajustes | null = null;
/** Solo en memoria: el sexo del perfil nunca se guarda. */
let perfil: Quien | null = null;

const resuelve = (a: Omit<Ajustes, 'elenco'>): Ajustes => ({ ...a, elenco: a.eleccion === 'perfil' ? (perfil ?? 'alternan') : a.eleccion });

/** Se recuerda la opción elegida y si se mueven. */
function lee(): Ajustes {
  if (actual) return actual;
  let eleccion: Eleccion = 'perfil';
  let quietas = sinMovimiento();
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? '{}') as Partial<Ajustes>;
    if (guardado.eleccion === 'chico' || guardado.eleccion === 'chica' || guardado.eleccion === 'alternan') eleccion = guardado.eleccion;
    if (guardado.quietas === true) quietas = true;
  } catch {
    // Almacenamiento bloqueado o ilegible: valores de partida.
  }
  actual = resuelve({ eleccion, quietas });
  return actual;
}

function avisa(): void {
  oyentes.forEach((o) => {
    o();
  });
}

export function cambiaAjustes(cambio: Partial<Omit<Ajustes, 'elenco'>>): void {
  actual = resuelve({ ...lee(), ...cambio });
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ eleccion: actual.eleccion, quietas: actual.quietas }));
  } catch {
    // El cambio vale para esta visita.
  }
  avisa();
}

/** Se llama al abrir un ZIP y, con null, al cerrarlo. */
export function usaPerfil(sexo: Datos['sexo']): void {
  perfil = sexo === null ? null : sexo === 'hombre' ? 'chico' : 'chica';
  actual = resuelve(lee());
  avisa();
}

export function useAjustes(): Ajustes {
  return useSyncExternalStore((o) => {
    oyentes.add(o);
    return () => oyentes.delete(o);
  }, lee);
}

/** Quién sale en la escena número `i`. */
export const quienSale = (elenco: Elenco, i: number): Quien => (elenco === 'alternan' ? (i % 2 === 0 ? 'chico' : 'chica') : elenco);
