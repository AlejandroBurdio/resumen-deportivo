/** Números pseudoaleatorios reproducibles (mulberry32): misma semilla, mismos datos. */
export class Azar {
  private estado: number;

  constructor(...semillas: number[]) {
    this.estado = semillas.reduce((h, s) => Math.imul(h ^ s, 0x9e3779b1) ^ (h >>> 15), 0x1234567);
    for (let i = 0; i < 4; i++) this.uno();
  }

  /** Decimal en [0, 1). */
  uno(): number {
    this.estado = (this.estado + 0x6d2b79f5) | 0;
    let t = Math.imul(this.estado ^ (this.estado >>> 15), 1 | this.estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  entre(min: number, max: number): number {
    return min + this.uno() * (max - min);
  }

  entero(min: number, max: number): number {
    return Math.floor(this.entre(min, max + 1));
  }

  /** Aproximación a una normal: media 0, desviación 1. */
  normal(): number {
    let suma = 0;
    for (let i = 0; i < 12; i++) suma += this.uno();
    return suma - 6;
  }

  ocurre(probabilidad: number): boolean {
    return this.uno() < probabilidad;
  }

  elige<T>(opciones: readonly [T, ...T[]]): T {
    return opciones[Math.floor(this.uno() * opciones.length)] ?? opciones[0];
  }
}

export function limita(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor));
}

export function redondea(valor: number, decimales = 0): number {
  const factor = 10 ** decimales;
  return Math.round(valor * factor) / factor;
}
