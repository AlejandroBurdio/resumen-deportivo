import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import type { ClienteDatos } from './datos/cliente';
import type { Datos } from './datos/modelo';
import { movimientosDe } from './calculo/escenas';
import { conRecorrido } from './datos/rutas';
import { acota, aniosDe, anioPorDefecto, deportesDe, enFechas, filtra, type Grupo } from './estado/filtros';
import { cargaFiguras } from './figuras/carga';
import { escribeRuta, FILTROS_DE, useRuta, VISTAS, type Vista } from './estado/ruta';
import { con, num } from './formato';
import { Banda } from './ui/Banda';
import { BarraFiltros } from './ui/BarraFiltros';
import { Limite } from './ui/Limite';
import { Vacio } from './ui/Piezas';
import { cargaExportador } from './video/carga';
import { Actividades } from './vistas/Actividades';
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
  void Promise.allSettled([cargaGraficas(), cargaFicha(), cargaSalud(), cargaRutas(), cargaHistoria(), cargaExportador(), cargaFiguras()]);
}

export function Navegacion() {
  const { vista, actividad, filtros } = useRuta();
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    // En el móvil el menú no cabe entero: se desplaza hasta la sección abierta.
    const actual = menu.current?.querySelector<HTMLElement>('[aria-current]');
    if (menu.current && actual) menu.current.scrollLeft = actual.offsetLeft - (menu.current.clientWidth - actual.offsetWidth) / 2;
  }, [vista, actividad]);
  return (
    <nav ref={menu} className="vistas" aria-label="Secciones">
      {(Object.keys(VISTAS) as Vista[]).map((v) => (
        <a key={v} href={escribeRuta(v, null, filtros)} aria-current={actividad === null && v === vista ? 'page' : undefined}>
          {VISTAS[v]}
        </a>
      ))}
    </nav>
  );
}

/** Quién entrena en la cabecera de cada página. */
const BANDAS: Record<Exclude<Vista, 'resumen'>, string> = {
  historia: 'baile',
  graficas: 'bici',
  records: 'correr',
  actividades: 'andar',
  rutas: 'senderismo',
  salud: 'yoga',
};

const SIN_DETALLE: readonly Grupo[] = ['fechas', 'deportes'];

export function Panel({ datos, cliente, esDemo }: { datos: Datos; cliente: ClienteDatos; esDemo: boolean }) {
  const { vista, actividad: id, seccion, filtros: crudos, version } = useRuta();
  useEffect(precarga, []);
  const { anios, defecto } = useMemo(
    () => ({
      anios: aniosDe(datos.actividades, datos.dias),
      defecto: anioPorDefecto(datos.actividades, datos.dias),
    }),
    [datos],
  );
  const enEjercicios = vista === 'actividades' && seccion === 'ejercicios';
  const grupos = enEjercicios ? SIN_DETALLE : FILTROS_DE[vista];
  // Solo los deportes que pueden salir en la página: la fuerza no tiene recorridos.
  const deportes = useMemo(() => {
    const { actividades: todas } = datos;
    return deportesDe(vista === 'rutas' ? conRecorrido(todas) : enEjercicios ? todas.filter((a) => movimientosDe([a]).lista.length > 0) : todas);
  }, [datos, enEjercicios, vista]);
  const filtros = useMemo(() => acota({ ...crudos, anio: crudos.anio ?? defecto }, grupos, deportes), [crudos, defecto, deportes, grupos]);
  const actividades = useMemo(() => filtra(datos.actividades, filtros), [datos, filtros]);
  const abierta = id === null ? null : datos.actividades.find((a) => a.id === id);
  const props = { datos, actividades, filtros, cliente };

  return (
    <>
      {id === null && vista !== 'resumen' && (
        <Banda titulo={VISTAS[vista]} figura={BANDAS[vista]} orden={Object.keys(VISTAS).indexOf(vista)} />
      )}
      {id === null && (
        <BarraFiltros
          key={vista === 'resumen' ? 'breve' : 'completa'}
          breve={vista === 'resumen'}
          filtros={filtros}
          version={version}
          anios={anios}
          deportes={deportes}
          grupos={grupos}
          estado={
            vista === 'salud'
              ? con(datos.dias.filter((d) => enFechas(d.dia, filtros)).length, 'días con datos')
              : `${num(actividades.length)} de ${num(datos.actividades.length)} actividades`
          }
        />
      )}
      <main className={id === null && vista === 'resumen' ? undefined : 'pagina'}>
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
              {vista === 'resumen' && <Resumen {...props} />}
              {vista === 'historia' && <Historia {...props} esDemo={esDemo} />}
              {vista === 'rutas' && <Rutas {...props} />}
              {vista === 'graficas' && <Graficas {...props} />}
              {vista === 'actividades' && <Actividades {...props} />}
              {vista === 'salud' && <Salud {...props} />}
              {vista === 'records' && <Records {...props} />}
            </>
          )}
        </Suspense>
        </Limite>
      </main>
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
    </>
  );
}
