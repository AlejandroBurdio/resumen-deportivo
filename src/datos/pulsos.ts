import { useEffect, useState } from 'react';
import type { Curva } from '../calculo/wod';
import type { ClienteDatos } from './cliente';
import type { Actividad } from './modelo';

/** Curvas ya leídas de cada ZIP abierto; se olvidan al cerrarlo. */
const leidas = new WeakMap<ClienteDatos, Map<string, Curva | null>>();

const memoria = (cliente: ClienteDatos): Map<string, Curva | null> => {
  const m = leidas.get(cliente) ?? new Map<string, Curva | null>();
  leidas.set(cliente, m);
  return m;
};

/** Lee el pulso de los entrenos de uno en uno, sin bloquear la página. */
export function usePulsos(cliente: ClienteDatos, actividades: readonly Actividad[], activo: boolean) {
  const [, setVuelta] = useState(0);
  const candidatas = actividades.filter((a) => a.inicioUtc !== null && a.pulsoMedio !== null);
  const clave = candidatas.map((a) => a.id).join();
  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    void (async () => {
      let pintado = performance.now();
      const m = memoria(cliente);
      for (const a of candidatas) {
        if (m.has(a.id) || a.inicioUtc === null) continue;
        const curva = await cliente.pide('leePulso', a.inicioUtc).catch(() => null);
        m.set(a.id, curva);
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- cambia durante la espera
        if (!vigente) return;
        if (performance.now() - pintado > 250) {
          pintado = performance.now();
          setVuelta((v) => v + 1);
        }
      }
      setVuelta((v) => v + 1);
    })();
    return () => {
      vigente = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la clave resume la lista
  }, [activo, clave, cliente]);

  const m = memoria(cliente);
  const curvas = candidatas.flatMap((actividad) => {
    const curva = m.get(actividad.id);
    return curva ? [{ actividad, curva }] : [];
  });
  return { curvas, hechas: candidatas.filter((a) => m.has(a.id)).length, total: candidatas.length };
}
