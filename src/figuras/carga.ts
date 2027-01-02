import { useEffect, useState } from 'react';
import type { Teatro } from './teatro';

export interface Figuras {
  teatro: Teatro;
  modulos: {
    sierra: typeof import('./sierra');
    pilas: typeof import('./pilas');
    pose: (ejercicio: string) => number;
  };
}

let pedido: Promise<Figuras | null> | null = null;

/** Descarga las figuras una sola vez. null: sin 3D, la web sigue funcionando sin ellas. */
export function cargaFiguras(): Promise<Figuras | null> {
  pedido ??= (async () => {
    // Sin WebGL 2 no se descarga nada.
    if (!document.createElement('canvas').getContext('webgl2')) return null;
    try {
      const [{ Teatro, pose }, sierra, pilas] = await Promise.all([
        import('./teatro'),
        import('./sierra'),
        import('./pilas'),
        document.fonts.ready,
      ]);
      return { teatro: await Teatro.carga(), modulos: { sierra, pilas, pose } };
    } catch {
      return null;
    }
  })();
  return pedido;
}

/** undefined mientras se cargan. */
export function useFiguras(): Figuras | null | undefined {
  const [figuras, setFiguras] = useState<Figuras | null>();
  useEffect(() => {
    let vigente = true;
    void cargaFiguras().then((f) => {
      if (vigente) setFiguras(f);
    });
    return () => {
      vigente = false;
    };
  }, []);
  return figuras;
}
