export interface Trazado {
  ancho: number;
  alto: number;
  /** Posición de cada muestra en el dibujo; null si no tiene GPS. */
  puntos: ([number, number] | null)[];
}

/** Proyecta el recorrido conservando las proporciones, con el norte arriba. */
export function proyecta(lat: readonly (number | null)[], lon: readonly (number | null)[], lado = 400): Trazado | null {
  const validos = lat.flatMap((la, i) => {
    const lo = lon[i] ?? null;
    // 0,0 es la posición que se graba cuando aún no hay señal.
    return la === null || lo === null || (la === 0 && lo === 0) ? [] : [{ i, la, lo }];
  });
  const primero = validos[0];
  if (!primero || validos.length < 2) return null;
  let [sur, norte, oeste, este] = [primero.la, primero.la, primero.lo, primero.lo];
  for (const { la, lo } of validos) {
    sur = Math.min(sur, la);
    norte = Math.max(norte, la);
    oeste = Math.min(oeste, lo);
    este = Math.max(este, lo);
  }
  const encogido = Math.cos((((sur + norte) / 2) * Math.PI) / 180);
  const mayor = Math.max((este - oeste) * encogido, norte - sur);
  if (mayor === 0) return null;
  const escala = lado / mayor;
  const puntos = Array<[number, number] | null>(lat.length).fill(null);
  for (const { i, la, lo } of validos) puntos[i] = [(lo - oeste) * encogido * escala, (norte - la) * escala];
  return { ancho: (este - oeste) * encogido * escala, alto: (norte - sur) * escala, puntos };
}

/** Forma de un recorrido dentro de un cuadro de lado 100, centrada. */
export type Silueta = ([number, number] | null)[];

export function silueta(
  lat: readonly (number | null)[],
  lon: readonly (number | null)[],
  maximo = 160,
): Silueta | null {
  const trazado = proyecta(lat, lon, 100);
  if (!trazado) return null;
  const { puntos, ancho, alto } = trazado;
  const paso = Math.max(1, puntos.length / maximo);
  const salida: Silueta = [];
  for (let i = 0; i < puntos.length; i += paso) {
    const p = puntos[Math.floor(i)] ?? null;
    salida.push(p && [p[0] + (100 - ancho) / 2, p[1] + (100 - alto) / 2]);
  }
  const ultimo = puntos.at(-1);
  if (ultimo) salida.push([ultimo[0] + (100 - ancho) / 2, ultimo[1] + (100 - alto) / 2]);
  return salida;
}

/** Trazo SVG; los huecos sin GPS cortan la línea. */
export function trazoSvg(puntos: Trazado['puntos']): string {
  let trazo = '';
  let sigue = false;
  for (const p of puntos) {
    if (p) trazo += `${sigue ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    sigue = p !== null;
  }
  return trazo;
}

/** Posición del valor más cercano en una lista ordenada. */
export function masCercano(ordenados: readonly number[], valor: number): number {
  let bajo = 0;
  let alto = ordenados.length - 1;
  while (alto - bajo > 1) {
    const medio = (bajo + alto) >> 1;
    if ((ordenados[medio] ?? 0) <= valor) bajo = medio;
    else alto = medio;
  }
  return valor - (ordenados[bajo] ?? 0) <= (ordenados[alto] ?? 0) - valor ? bajo : Math.max(0, alto);
}
