import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { Actividad } from '../datos/modelo';
import { esDeGimnasio } from '../calculo/escenas';
import { estudia, GUIAS, pulsoDeReferencia } from '../calculo/wod';
import { usePulsos } from '../datos/pulsos';
import { useRutas } from '../datos/rutas';
import { enFechas } from '../estado/filtros';
import { useFiguras } from '../figuras/carga';
import { cambiaFiltros } from '../estado/ruta';
import { num } from '../formato';
import { COLOR_TIPO } from '../ui/colores';
import { useAjustes } from '../ui/ajustes';
import { descarga } from '../ui/descarga';
import { sinMovimiento } from '../ui/movimiento';
import { Panel, Segmentos, Vacio } from '../ui/Piezas';
import { cargaExportador } from '../video/carga';
import { dibuja } from '../video/dibuja';
import type { Formato } from '../video/exporta';
import {
  creaGuion,
  duracion,
  escenaEn,
  ESCENAS,
  ESCENAS_DELICADAS,
  inicioDe,
  type ClaveEscena,
  type Guion,
} from '../video/guion';
import type { PropsVista } from './tipos';

const FORMATOS: readonly (readonly [Formato, string])[] = [
  ['vertical', 'Vertical'],
  ['cuadrado', 'Cuadrado'],
  ['horizontal', 'Horizontal'],
];
/** La vista previa se dibuja a menor tamaño que el vídeo final. */
const PREVIA: Record<Formato, [number, number]> = { vertical: [720, 1280], cuadrado: [1080, 1080], horizontal: [1280, 720] };

const CLAVES = Object.keys(ESCENAS) as ClaveEscena[];

function Reproductor({ guion, formato, alMover }: { guion: Guion; formato: Formato; alMover: (t: number) => void }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const total = duracion(guion);
  const instante = useRef(0);
  const figuras = useFiguras();
  const [t, setT] = useState(0);
  const [enMarcha, setEnMarcha] = useState(() => !sinMovimiento());
  const { indice } = escenaEn(guion, t);

  const coloca = (nuevo: number) => {
    instante.current = Math.min(total, Math.max(0, nuevo));
    setT(instante.current);
    alMover(instante.current);
  };
  const pinta = useEffectEvent(() => {
    const c = lienzo.current?.getContext('2d', { alpha: false });
    if (c) dibuja(c, guion, Math.min(instante.current, total), figuras ?? null);
  });

  const avanza = useEffectEvent((segundos: number) => {
    const nuevo = instante.current + segundos;
    coloca(nuevo);
    pinta();
    if (nuevo >= total) setEnMarcha(false);
  });
  useEffect(() => {
    if (!enMarcha) return;
    let previo = performance.now();
    let cuadro = requestAnimationFrame(function paso(ahora) {
      // Tras volver de otra pestaña no salta de golpe.
      avanza(Math.min(0.1, Math.max(0, (ahora - previo) / 1000)));
      previo = ahora;
      cuadro = requestAnimationFrame(paso);
    });
    return () => {
      cancelAnimationFrame(cuadro);
    };
  }, [enMarcha]);

  useEffect(() => {
    pinta();
    let vigente = true;
    // Si la tipografía llega después, se repinta con ella.
    void document.fonts.ready.then(() => {
      if (vigente) pinta();
    });
    return () => {
      vigente = false;
    };
  }, [guion, formato, t, figuras]);

  const alterna = () => {
    if (!enMarcha && instante.current >= total) coloca(0);
    setEnMarcha(!enMarcha);
  };
  // Un pelín dentro de la escena: con el vídeo parado se ve ya completa.
  const salta = (i: number) => {
    const destino = Math.min(guion.escenas.length - 1, Math.max(0, i));
    coloca(inicioDe(guion, destino) + (enMarcha ? 0 : (guion.escenas[destino]?.segundos ?? 0) - 0.05));
  };
  const [ancho, alto] = PREVIA[formato];

  return (
    <div className="reproductor" data-formato={formato}>
      <div className="pantalla">
        {/* El botón de debajo hace lo mismo con teclado. */}
        <canvas
          ref={lienzo}
          width={ancho}
          height={alto}
          aria-hidden="true"
          onClick={alterna}
        />
        <p className="oculto">Escena actual: {guion.escenas[indice]?.relato}</p>
        <div className="tramos">
          {guion.escenas.map((e, i) => {
            const desde = inicioDe(guion, i);
            const lleno = Math.min(1, Math.max(0, (t - desde) / e.segundos));
            return (
              <button
                key={i}
                type="button"
                aria-label={`Ir a ${e.nombre ?? ESCENAS[e.clave]}`}
                aria-current={i === indice}
                onClick={() => {
                  salta(i);
                }}
              >
                <span style={{ transform: `scaleX(${lleno})` }} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="mandos">
        <button type="button" className="boton suave" onClick={() => { salta(indice - 1); }} disabled={indice === 0}>
          ← <span className="oculto">Escena anterior</span>
        </button>
        <button type="button" className="boton" onClick={alterna}>
          {enMarcha ? 'Pausa' : t >= total ? 'Ver otra vez' : 'Reproducir'}
        </button>
        <button
          type="button"
          className="boton suave"
          onClick={() => { salta(indice + 1); }}
          disabled={indice === guion.escenas.length - 1}
        >
          → <span className="oculto">Escena siguiente</span>
        </button>
      </div>
    </div>
  );
}

type Exportacion =
  | { fase: 'espera' }
  | { fase: 'creando'; fraccion: number }
  | { fase: 'lista'; fichero: File }
  | { fase: 'error'; mensaje: string };

const puedeCompartir = (fichero: File) =>
  typeof navigator.canShare === 'function' && navigator.canShare({ files: [fichero] });

export default function Historia({ datos, actividades, filtros, cliente, esDemo }: PropsVista & { esDemo: boolean }) {
  const [formato, setFormato] = useState<Formato>('vertical');
  const [nombre, setNombre] = useState('');
  const [elegidas, setElegidas] = useState<ReadonlySet<ClaveEscena>>(
    () => new Set(CLAVES.filter((c) => !ESCENAS_DELICADAS.includes(c))),
  );
  const [exportacion, setExportacion] = useState<Exportacion>({ fase: 'espera' });
  const { elenco } = useAjustes();
  const instante = useRef(0);
  const control = useRef<AbortController | null>(null);
  const { rutas, hechas, total } = useRutas(cliente, actividades, elegidas.has('rutas'));
  const leyendoRutas = elegidas.has('rutas') && hechas < total;

  // Los recorridos entran en el guion de una vez, cuando ya están todos.
  const siluetas = useMemo(
    () => (leyendoRutas ? [] : rutas.map(({ actividad, silueta }) => ({ silueta, deporte: actividad.deporte }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `rutas` es nueva en cada pintado; `hechas` indica si cambia
    [leyendoRutas, hechas, actividades],
  );
  // Los discos, igual que en el resumen: del color de cómo fue cada entreno.
  const maximo = useMemo(() => pulsoDeReferencia(datos.actividades), [datos]);
  const entrenos = useMemo(() => actividades.filter((a) => esDeGimnasio(a.deporte)), [actividades]);
  const conPulsos = elegidas.has('gimnasio') && filtros.anio !== 'todos' && maximo !== null;
  const pulsos = usePulsos(cliente, entrenos, conPulsos);
  const leyendoPulsos = conPulsos && pulsos.hechas < pulsos.total;
  const discos = useMemo(
    () =>
      leyendoPulsos || maximo === null
        ? new Map<string, string>()
        : new Map(
            pulsos.curvas.map(({ actividad, curva }) => [
              actividad.id,
              COLOR_TIPO[GUIAS[actividad.deporte === 'hiit' ? 'hiit' : 'fuerza'].tipoDe(estudia(curva, maximo))],
            ]),
          ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `curvas` es nueva en cada pintado; `hechas` indica si cambia
    [leyendoPulsos, pulsos.hechas, entrenos, maximo],
  );
  const leyendo = leyendoRutas || leyendoPulsos;
  const guion = useMemo(
    () =>
      filtros.anio === 'todos'
        ? null
        : creaGuion({
            anio: filtros.anio,
            actividades,
            dias: datos.dias.filter((d) => enFechas(d.dia, filtros)),
            siluetas,
            nombre,
            esDemo,
            elegidas,
            discos,
            elenco,
          }),
    [actividades, datos, discos, elegidas, elenco, esDemo, filtros, nombre, siluetas],
  );

  useEffect(() => () => control.current?.abort(), []);
  // Un vídeo hecho con otras opciones ya no vale.
  const [anterior, setAnterior] = useState({ guion, formato });
  if (anterior.guion !== guion || anterior.formato !== formato) {
    setAnterior({ guion, formato });
    if (exportacion.fase === 'lista' || exportacion.fase === 'error') setExportacion({ fase: 'espera' });
  }

  if (filtros.anio === 'todos' || guion === null) return <EligeAnio actividades={datos.actividades} />;
  if (actividades.length === 0) return <Vacio>Ninguna actividad cumple estos filtros.</Vacio>;

  const crea = async () => {
    const aborta = new AbortController();
    control.current = aborta;
    setExportacion({ fase: 'creando', fraccion: 0 });
    try {
      const { exportaVideo } = await cargaExportador();
      const fichero = await exportaVideo(guion, formato, (fraccion) => { setExportacion({ fase: 'creando', fraccion }); }, aborta.signal);
      descarga(fichero, fichero.name);
      setExportacion({ fase: 'lista', fichero });
    } catch (error) {
      if (aborta.signal.aborted) {
        setExportacion({ fase: 'espera' });
        return;
      }
      const { SinCodificador } = await cargaExportador();
      setExportacion({
        fase: 'error',
        mensaje:
          error instanceof SinCodificador
            ? 'Este navegador no puede crear vídeos. Prueba con Chrome, Edge o Safari actualizados; la imagen sí la puedes descargar.'
            : 'No se ha podido crear el vídeo. Prueba con el formato cuadrado o cierra otras pestañas.',
      });
    }
  };
  const imagen = async () => {
    try {
      const { exportaImagen } = await cargaExportador();
      const fichero = await exportaImagen(guion, formato, instante.current);
      descarga(fichero, fichero.name);
    } catch {
      setExportacion({ fase: 'error', mensaje: 'No se ha podido crear la imagen.' });
    }
  };
  const creando = exportacion.fase === 'creando';

  return (
    <div className="historia">
      {guion.escenas.length === 0 ? (
        <Vacio>Elige al menos una escena.</Vacio>
      ) : (
        <Reproductor guion={guion} formato={formato} alMover={(t) => { instante.current = t; }} />
      )}
      <div className="historia-lado">
        <Panel titulo="Hazlo tuyo" nota="El vídeo cuenta el año entero. Elige arriba un deporte y hablará solo de él.">
          <fieldset className="opciones" disabled={creando}>
            <legend className="oculto">Opciones del vídeo</legend>
            <Segmentos etiqueta="Formato" valor={formato} opciones={FORMATOS} alCambiar={setFormato} />
            <label className="campo">
              <span>Tu nombre (opcional)</span>
              <input type="text" maxLength={24} value={nombre} onChange={(e) => { setNombre(e.target.value); }} />
            </label>
            <div className="escenas" role="group" aria-label="Escenas">
              {CLAVES.map((c) => (
                <label key={c} className="casilla">
                  <input
                    type="checkbox"
                    checked={elegidas.has(c)}
                    onChange={(e) => {
                      const nuevas = new Set(elegidas);
                      if (e.target.checked) nuevas.add(c);
                      else nuevas.delete(c);
                      setElegidas(nuevas);
                    }}
                  />
                  {ESCENAS[c]}
                  {elegidas.has(c) && !(c === 'rutas' && leyendoRutas) && !guion.escenas.some((e) => e.clave === c) && (
                    <span className="nota">sin datos</span>
                  )}
                </label>
              ))}
            </div>
            {leyendoRutas && (
              <p className="nota" role="status">
                Leyendo recorridos: {num(hechas)} de {num(total)}
              </p>
            )}
            {leyendoPulsos && (
              <p className="nota" role="status">
                Leyendo el pulso de tus entrenos: {num(pulsos.hechas)} de {num(pulsos.total)}
              </p>
            )}
            <p className="nota">
              Recorridos y Salud empiezan desactivados porque son más personales. Los récords no llevan el nombre de la
              actividad.
            </p>
          </fieldset>
        </Panel>
        <Panel titulo="Llévatelo" nota={`${num(duracion(guion))} segundos, sin sonido. Se crea en tu navegador y no se sube a ningún sitio.`}>
          {creando ? (
            <div className="creando">
              <progress max={1} value={exportacion.fraccion} aria-label="Progreso del vídeo" />
              <p role="status">Creando el vídeo: {num(exportacion.fraccion * 100)} %</p>
              <button type="button" className="boton suave" onClick={() => control.current?.abort()}>
                Cancelar
              </button>
            </div>
          ) : (
            <div className="controles">
              <button
                type="button"
                className="boton"
                onClick={() => void crea()}
                disabled={guion.escenas.length === 0 || leyendo}
              >
                Descargar vídeo
              </button>
              <button type="button" className="boton suave" onClick={() => void imagen()} disabled={guion.escenas.length === 0}>
                Descargar esta imagen
              </button>
            </div>
          )}
          {exportacion.fase === 'lista' && (
            <div className="controles">
              <p role="status">Vídeo descargado: {exportacion.fichero.name}</p>
              {puedeCompartir(exportacion.fichero) && (
                <button
                  type="button"
                  className="boton suave"
                  onClick={() => {
                    // Cancelar el menú de compartir no es un error.
                    navigator.share({ files: [exportacion.fichero] }).catch(() => undefined);
                  }}
                >
                  Compartir
                </button>
              )}
            </div>
          )}
          {exportacion.fase === 'error' && (
            <p className="error" role="alert">
              {exportacion.mensaje}
            </p>
          )}
        </Panel>
        <details className="tabla-datos">
          <summary>Leer el vídeo como texto</summary>
          <ol className="relato">
            {guion.escenas.map((e, i) => (
              <li key={i}>{e.relato}</li>
            ))}
          </ol>
        </details>
      </div>
    </div>
  );
}

function EligeAnio({ actividades }: { actividades: readonly Actividad[] }) {
  const anios = [...new Set(actividades.map((a) => a.dia.slice(0, 4)))].sort().reverse();
  return (
    <div className="vacio">
      <p>El vídeo cuenta un solo año. ¿Cuál quieres ver?</p>
      <div className="controles centrados">
        {anios.map((a) => (
          <button key={a} type="button" className="boton" onClick={() => { cambiaFiltros({ anio: Number(a) }, true); }}>
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}
