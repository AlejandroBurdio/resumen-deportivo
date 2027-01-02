import type { ReactNode } from 'react';
import { fondoEscena } from './colores';
import { quienSale, useAjustes } from './ajustes';
import { Figura } from './Figura';

interface Props {
  titulo: string;
  figura: string;
  /** Alterna el chico y la chica de una página a otra. */
  orden?: number;
  children?: ReactNode;
}

/** Cabecera de página: el título y alguien entrenando al lado. */
export function Banda({ titulo, figura, orden = 0, children }: Props) {
  const { elenco } = useAjustes();
  const ejercicio = figura === 'crossfit' ? 'sentadilla' : figura;
  return (
    <header className="banda" style={{ background: fondoEscena(figura) }}>
      <div className="banda-texto">
        <h1 tabIndex={-1}>{titulo}</h1>
        {children}
      </div>
      <Figura className="banda-figura" ejercicio={ejercicio} reparto={quienSale(elenco, orden)} />
    </header>
  );
}
