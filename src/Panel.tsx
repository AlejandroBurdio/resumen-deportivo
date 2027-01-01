import { lazy, Suspense, useEffect, useMemo } from 'react';
import type { ClienteDatos } from './datos/cliente';
import type { Datos } from './datos/modelo';
import { aniosDe, anioPorDefecto, deportesDe, filtra } from './estado/filtros';
import { escribeRuta, useRuta, VISTAS, type Vista } from './estado/ruta';
import { BarraFiltros } from './ui/BarraFiltros';
import { Limite } from './ui/Limite';
import { Vacio } from './ui/Piezas';
import { cargaExportador } from './video/carga';
import { Actividades } from './vistas/Actividades';
import { Explorador } from './vistas/Explorador';
import { Records } from './vistas/Records';
import { Resumen } from './vistas/Resumen';

const cargaGraficas = () => import('./vistas/Graficas');
const cargaFicha = () => import('./vistas/Ficha');
const cargaSalud = () => import('./vistas/Salud');
const cargaRutas = () => import('./vistas/Rutas');
const cargaHistoria = () => import('./vistas/Historia');
const Rutas = lazy(cargaRutas);
const Historia = lazy(cargaHistoria);
const Graficas = lazy(cargaGraficas);
const Ficha = lazy(cargaFicha);
const Salud = lazy(cargaSalud);

/** Trae ya las secciones diferidas: así siguen disponibles aunque se publique otra versión o falle la red. */
function precarga(): void {
  void Promise.allSettled([cargaGraficas(), cargaFicha(), cargaSalud(), cargaRutas(), cargaHistoria(), cargaExportador()]);
}

export function Panel({ datos, cliente, esDemo }: { datos: Datos; cliente: ClienteDatos; esDemo: boolean }) {
  const { vista, actividad: id, filtros: crudos, version } = useRuta();
  useEffect(precarga, []);
  const { anios, deportes, defecto } = useMemo(
    () => ({
      anios: aniosDe(datos.actividades, datos.dias),
      deportes: deportesDe(datos.actividades),
      defecto: anioPorDefecto(datos.actividades, datos.dias),
    }),
    [datos],
  );
  const filtros = useMemo(() => ({ ...crudos, anio: crudos.anio ?? defecto }), [crudos, defecto]);
  const actividades = useMemo(() => filtra(datos.actividades, filtros), [datos, filtros]);
  const abierta = id === null ? null : datos.actividades.find((a) => a.id === id);
  const props = { datos, actividades, filtros, cliente };

  return (
    <>
      <nav className="vistas" aria-label="Secciones">
        {(Object.keys(VISTAS) as Vista[]).map((v) => (
          <a key={v} href={escribeRuta(v, null, crudos)} aria-current={id === null && v === vista ? 'page' : undefined}>
            {VISTAS[v]}
          </a>
        ))}
      </nav>
      <BarraFiltros
        filtros={filtros}
        version={version}
        anios={anios}
        deportes={deportes}
        encontradas={actividades.length}
        total={datos.actividades.length}
      />
      {datos.avisos.length > 0 && (
        <details className="avisos">
          <summary>Avisos de la importación ({datos.avisos.length})</summary>
          <ul>
            {datos.avisos.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </details>
      )}
      <main>
        <Limite key={id ?? vista}>
        <Suspense fallback={<Vacio>Cargando…</Vacio>}>
          {id !== null ? (
            abierta ? (
              <Ficha key={abierta.id} actividad={abierta} cliente={cliente} />
            ) : (
              <Vacio>Esta actividad no está en los datos cargados.</Vacio>
            )
          ) : (
            <>
              <h1 className="oculto">{VISTAS[vista]}</h1>
              {vista === 'resumen' && <Resumen {...props} />}
              {vista === 'historia' && <Historia {...props} esDemo={esDemo} />}
              {vista === 'rutas' && <Rutas {...props} />}
              {vista === 'graficas' && <Graficas {...props} />}
              {vista === 'actividades' && <Actividades {...props} />}
              {vista === 'salud' && <Salud {...props} />}
              {vista === 'explorador' && <Explorador {...props} />}
              {vista === 'records' && <Records {...props} />}
            </>
          )}
        </Suspense>
        </Limite>
      </main>
    </>
  );
}
