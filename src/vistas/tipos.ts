import type { ClienteDatos } from '../datos/cliente';
import type { Actividad, Datos } from '../datos/modelo';
import type { Filtros } from '../estado/filtros';

export interface PropsVista {
  datos: Datos;
  /** Actividades que cumplen los filtros. */
  actividades: Actividad[];
  /** Filtros con el año ya resuelto. */
  filtros: Filtros & { anio: number | 'todos' };
  cliente: ClienteDatos;
}
