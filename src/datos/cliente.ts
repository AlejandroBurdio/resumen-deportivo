import type { Progreso } from './modelo';
import type { Operacion, Operaciones, Respuesta } from './protocolo';

interface Pendiente {
  resuelve: (salida: never) => void;
  rechaza: (error: Error) => void;
  alProgresar: ((p: Progreso) => void) | undefined;
}

/** Habla con el worker que tiene el ZIP abierto. */
export class ClienteDatos {
  private readonly worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  private readonly pendientes = new Map<number, Pendiente>();
  private siguiente = 0;

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<Respuesta>) => {
      const p = this.pendientes.get(data.id);
      if (!p) return;
      if (data.clase === 'progreso') {
        p.alProgresar?.(data.progreso);
        return;
      }
      this.pendientes.delete(data.id);
      if (data.clase === 'error') p.rechaza(new Error(data.mensaje));
      else p.resuelve(data.salida as never);
    };
    this.worker.onerror = () => {
      this.cierra('Se ha interrumpido la lectura del ZIP.');
    };
  }

  pide<O extends Operacion>(
    operacion: O,
    entrada: Operaciones[O]['entrada'],
    alProgresar?: (p: Progreso) => void,
  ): Promise<Operaciones[O]['salida']> {
    return new Promise((resuelve, rechaza) => {
      const id = this.siguiente++;
      this.pendientes.set(id, { resuelve, rechaza, alProgresar });
      this.worker.postMessage({ id, operacion, entrada });
    });
  }

  /** Termina el worker y libera el ZIP. */
  cierra(motivo = 'Lectura cancelada.'): void {
    this.worker.terminate();
    for (const p of this.pendientes.values()) p.rechaza(new Error(motivo));
    this.pendientes.clear();
  }
}
