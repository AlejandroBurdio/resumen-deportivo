import { useEffect, useRef, useState } from 'react';

export const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lleva el número mostrado hasta el nuevo valor. Con movimiento reducido cambia al instante. */
export function useCuenta(valor: number | null, ms = 700): number | null {
  const [mostrado, setMostrado] = useState(() => (sinMovimiento() ? valor : valor === null ? null : 0));
  const actual = useRef(mostrado ?? 0);
  useEffect(() => {
    const desde = actual.current;
    const inicio = performance.now();
    const fijo = valor === null || sinMovimiento();
    let cuadro = requestAnimationFrame(function avanza(ahora) {
      const p = fijo ? 1 : Math.min(1, Math.max(0, (ahora - inicio) / ms));
      const v = valor === null ? null : p === 1 ? valor : desde + (valor - desde) * (1 - (1 - p) ** 3);
      actual.current = v ?? 0;
      setMostrado(v);
      if (p < 1) cuadro = requestAnimationFrame(avanza);
    });
    return () => {
      cancelAnimationFrame(cuadro);
    };
  }, [valor, ms]);
  return mostrado;
}
