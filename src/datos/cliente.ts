import urlWorker from './worker?worker&url';
import type { Progreso } from './modelo';
import type { Operacion, Operaciones, Respuesta } from './protocolo';

interface Pendiente {
  resuelve: (salida: never) => void;
  rechaza: (error: Error) => void;
  alProgresar: ((p: Progreso) => void) | undefined;
}

/**
 * Un worker cargado desde su URL no hereda la CSP de la página, y GitHub Pages
 * no permite enviarla en cabeceras. Uno creado desde un blob sí la hereda: así
 * `connect-src 'self'` protege también al código que lee los datos.
 */
function creaWorker(): Worker {
  const codigo = `import ${JSON.stringify(new URL(urlWorker, window.location.href).href)};`;
  const url = URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' }));
  const worker = new Worker(url, { type: 'module' });
  // El navegador ya no necesita la URL cuando llega la primera respuesta.
  worker.addEventListener(
    'message',
    () => {
      URL.revokeObjectURL(url);
    },
    { once: true },
  );
  return worker;
}

/** Habla con el worker que tiene el ZIP abierto. */
export class ClienteDatos {
  private readonly worker = creaWorker();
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
