import { useSyncExternalStore } from 'react';
import { escribeFiltros, leeFiltros, SIN_FILTROS, type Filtros, type Grupo } from './filtros';

export const VISTAS = {
  resumen: 'Resumen',
  historia: 'Tu año',
  graficas: 'Gráficas',
  records: 'Récords',
  actividades: 'Actividades',
  rutas: 'Rutas',
  salud: 'Salud',
} as const;
export type Vista = keyof typeof VISTAS;

/** Los filtros de cada página, además del año. */
export const FILTROS_DE: Record<Vista, readonly Grupo[]> = {
  resumen: ['fechas'],
  historia: ['deportes'],
  graficas: ['fechas', 'deportes'],
  records: ['fechas', 'deportes'],
  actividades: ['fechas', 'deportes', 'detalle'],
  rutas: ['fechas', 'deportes'],
  salud: ['fechas'],
};

export interface Ruta {
  vista: Vista;
  /** Actividad abierta, si hay alguna. */
  actividad: string | null;
  /** Parte de la vista, como los ejercicios dentro de Actividades. */
  seccion: string | null;
  filtros: Filtros;
  /** Cambia cuando los filtros no vienen del propio formulario, para que se vuelva a pintar. */
  version: number;
}

/*
 * El estado va en el fragmento (#), que el navegador nunca envía al servidor:
 * ni los filtros ni los textos buscados salen del equipo.
 */
export function leeRuta(hash: string, version = 0): Ruta {
  const [camino = '', consulta = ''] = hash.replace(/^#\/?/, '').split('?', 2);
  const [vista = '', id] = camino.split('/');
  return {
    vista: Object.hasOwn(VISTAS, vista) ? (vista as Vista) : 'resumen',
    actividad: vista === 'actividad' && id ? decodeURIComponent(id) : null,
    seccion: vista !== 'actividad' && id ? id : null,
    filtros: leeFiltros(new URLSearchParams(consulta)),
    version,
  };
}

export function escribeRuta(vista: Vista, actividad: string | null, filtros: Filtros, seccion: string | null = null): string {
  const consulta = escribeFiltros(filtros).toString();
  const camino = actividad === null ? (seccion === null ? vista : `${vista}/${encodeURIComponent(seccion)}`) : `actividad/${encodeURIComponent(actividad)}`;
  return `#/${camino}${consulta ? `?${consulta}` : ''}`;
}

const oyentes = new Set<() => void>();
let actual: Ruta | null = null;

function lee(): Ruta {
  actual ??= leeRuta(window.location.hash);
  return actual;
}

function alCambiarHash(): void {
  actual = leeRuta(window.location.hash, lee().version + 1);
  oyentes.forEach((o) => {
    o();
  });
}

function suscribe(oyente: () => void): () => void {
  if (oyentes.size === 0) window.addEventListener('hashchange', alCambiarHash);
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
    if (oyentes.size === 0) window.removeEventListener('hashchange', alCambiarHash);
  };
}

export function useRuta(): Ruta {
  return useSyncExternalStore(suscribe, lee);
}

/** Cambia los filtros sin llenar el historial. */
export function cambiaFiltros(cambio: Partial<Filtros>, repinta = false): void {
  const previa = lee();
  actual = {
    ...previa,
    filtros: { ...previa.filtros, ...cambio },
    version: previa.version + (repinta ? 1 : 0),
  };
  try {
    history.replaceState(null, '', escribeRuta(actual.vista, actual.actividad, actual.filtros, actual.seccion));
  } catch {
    // Safari limita los cambios seguidos de URL; el estado en memoria sigue siendo correcto.
  }
  oyentes.forEach((o) => {
    o();
  });
}

/** Quita el año y los filtros de la página abierta. */
export function limpiaFiltros(grupos: readonly Grupo[] = ['fechas', 'deportes', 'detalle']): void {
  const { anio, desde, hasta, deportes, ...detalle } = SIN_FILTROS;
  cambiaFiltros(
    {
      anio,
      ...(grupos.includes('fechas') ? { desde, hasta } : {}),
      ...(grupos.includes('deportes') ? { deportes } : {}),
      ...(grupos.includes('detalle') ? detalle : {}),
    },
    true,
  );
}
