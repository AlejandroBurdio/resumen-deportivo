import type { Group, Object3D, Quaternion, Texture, Vector3, WebGLRenderer } from 'three';

/** Estado de un instante: qué suelo trae el movimiento y dónde está la cadera. */
export interface Instante {
  base?: string;
  q: { ca: Vector3 };
}
export interface Atleta {
  g: Group;
  /** Movimientos disponibles; `T` es lo que dura uno, en segundos. */
  EJ: Record<string, { T: number } | undefined>;
  P: { H: Record<string, Object3D>; R0: Record<string, { q: Quaternion }> };
  pon(t: number, ejercicio?: string): Instante;
}
export function motor(canvas: HTMLCanvasElement): { re: WebGLRenderer; env: Texture | null; lento: boolean };
export function monta(datos: unknown, texturas: Record<string, Texture>, colores: readonly string[]): Atleta;
