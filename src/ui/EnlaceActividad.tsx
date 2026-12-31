import type { ReactNode } from 'react';
import type { Actividad } from '../datos/modelo';
import { escribeRuta, useRuta } from '../estado/ruta';

export function EnlaceActividad({ actividad, children }: { actividad: Actividad; children?: ReactNode }) {
  const { vista, filtros } = useRuta();
  return (
    <a href={escribeRuta(vista, actividad.id, filtros)}>{children ?? actividad.nombre ?? 'Actividad sin nombre'}</a>
  );
}
