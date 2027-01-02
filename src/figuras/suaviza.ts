/** Media ponderada de los días vecinos: convierte los paseos sueltos en montañas. */
export function suaviza(horas: readonly number[]): number[] {
  return horas.map((_, i) => {
    let s = 0;
    let pesos = 0;
    for (let j = -5; j <= 5; j++) {
      const h = horas[i + j];
      if (h === undefined) continue;
      s += h * (6 - Math.abs(j));
      pesos += 6 - Math.abs(j);
    }
    return s / pesos;
  });
}
