import type { Silueta } from '../calculo/recorrido';
import type { DetalleFit } from './fit';
import type { Datos, Progreso } from './modelo';

export interface Operaciones {
  importa: { entrada: Blob; salida: Datos };
  leeFit: { entrada: number; salida: DetalleFit | null };
  /** Silueta del recorrido, sin coordenadas. */
  leeRuta: { entrada: number; salida: Silueta | null };
  leeJson: { entrada: string; salida: unknown };
}
export type Operacion = keyof Operaciones;

export type Peticion = {
  [O in Operacion]: { id: number; operacion: O; entrada: Operaciones[O]['entrada'] };
}[Operacion];

export type Respuesta =
  | { id: number; clase: 'progreso'; progreso: Progreso }
  | { id: number; clase: 'resultado'; salida: unknown }
  | { id: number; clase: 'error'; mensaje: string };
