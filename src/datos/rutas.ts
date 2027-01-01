import { useEffect, useState } from 'react';
import type { Silueta } from '../calculo/recorrido';
import type { ClienteDatos } from './cliente';
import type { Actividad } from './modelo';

export interface Ruta {
  actividad: Actividad;
  silueta: Silueta;
}

/** Siluetas ya leídas de cada ZIP abierto; se olvidan al cerrarlo. */
const leidas = new WeakMap<ClienteDatos, Map<string, Silueta | null>>();

function memoria(cliente: ClienteDatos): Map<string, Silueta | null> {
  let m = leidas.get(cliente);
  if (!m) {
    m = new Map();
    leidas.set(cliente, m);
  }
  return m;
}

/** Solo las que pueden tener recorrido. */
export const conRecorrido = (actividades: readonly Actividad[]) =>
  actividades.filter((a) => a.inicioUtc !== null && (a.distancia ?? 0) > 0);

/** Lee los recorridos de uno en uno y los va entregando según llegan. */
export function useRutas(cliente: ClienteDatos, actividades: readonly Actividad[], activo = true) {
  const [, setVuelta] = useState(0);
  const candidatas = conRecorrido(actividades);
  const clave = candidatas.map((a) => a.id).join();
  const m = memoria(cliente);

  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    void (async () => {
      let pintado = performance.now();
      for (const a of conRecorrido(actividades)) {
        if (memoria(cliente).has(a.id) || a.inicioUtc === null) continue;
        const silueta = await cliente.pide('leeRuta', a.inicioUtc).catch(() => null);
        memoria(cliente).set(a.id, silueta);
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- cambia durante la espera
        if (!vigente) return;
        if (performance.now() - pintado > 200) {
          pintado = performance.now();
          setVuelta((v) => v + 1);
        }
      }
      setVuelta((v) => v + 1);
    })();
    return () => {
      vigente = false;
    };
    // La clave resume la lista: así no se reinicia si solo cambia la referencia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activo, clave, cliente]);

  const rutas: Ruta[] = candidatas.flatMap((actividad) => {
    const silueta = m.get(actividad.id);
    return silueta ? [{ actividad, silueta }] : [];
  });
  const hechas = candidatas.filter((a) => m.has(a.id)).length;
  return { rutas, hechas, total: candidatas.length };
}
