import { esRegistro, type Registro } from '../datos/lectura';

export interface Coleccion {
  /** Camino dentro del fichero; vacío para la raíz. */
  camino: string;
  filas: Registro[];
}

const PROFUNDIDAD = 5;

/**
 * Encuentra todas las listas de registros de un JSON cualquiera. Las listas
 * que se repiten en cada registro se unen en una sola colección.
 */
export function colecciones(json: unknown): Coleccion[] {
  const encontradas = new Map<string, Registro[]>();
  const recorre = (valor: unknown, camino: string, nivel: number): void => {
    if (nivel > PROFUNDIDAD) return;
    if (Array.isArray(valor)) {
      const elementos = valor as unknown[];
      const filas = elementos.filter(esRegistro);
      const sueltos = nivel === 0 ? elementos.filter((e) => !esRegistro(e)).map((e) => ({ valor: e })) : [];
      if (filas.length + sueltos.length === 0) return;
      const lista = encontradas.get(camino) ?? [];
      encontradas.set(camino, lista);
      for (const f of [...filas, ...sueltos]) lista.push(f);
      for (const f of filas) entra(f, camino, nivel);
    } else if (esRegistro(valor)) {
      if (nivel === 0) encontradas.set(camino, [valor]);
      entra(valor, camino, nivel);
    } else if (nivel === 0) {
      encontradas.set(camino, [{ valor }]);
    }
  };
  const entra = (r: Registro, camino: string, nivel: number) => {
    for (const [clave, v] of Object.entries(r)) {
      if (typeof v === 'object' && v !== null) recorre(v, camino ? `${camino}.${clave}` : clave, nivel + 1);
    }
  };
  recorre(json, '', 0);
  return [...encontradas].map(([camino, filas]) => ({ camino, filas }));
}

/** Registros que solo contienen listas, como [{ summarizedActivitiesExport: [...] }]. */
const esEnvoltorio = ({ filas }: Coleccion) => filas.every((f) => Object.values(f).every(Array.isArray));

/** La colección más externa con varios registros o, si no hay, la más externa con datos propios. */
export function principal(lista: readonly Coleccion[]): Coleccion | undefined {
  const conDatos = lista.filter((c) => !esEnvoltorio(c));
  return conDatos.find((c) => c.filas.length > 1) ?? conDatos[0] ?? lista[0];
}

export function columnasDe(filas: readonly Registro[]): string[] {
  const columnas = new Set<string>();
  for (const f of filas) for (const c of Object.keys(f)) columnas.add(c);
  return [...columnas];
}

/** Texto de una celda; null si el campo falta o está vacío. */
export function textoCelda(valor: unknown): string | null {
  if (valor === null || valor === undefined || valor === '') return null;
  return typeof valor === 'string' ? valor : JSON.stringify(valor);
}

export function valorOrden(valor: unknown): string | number | null {
  return typeof valor === 'number' ? valor : textoCelda(valor);
}
