import type { EChartsType } from 'echarts/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { movimientosDe, papelDe } from '../calculo/escenas';
import { gestoDe } from '../calculo/reparto';
import { masCercano, proyecta, trazoSvg } from '../calculo/recorrido';
import type { ClienteDatos } from '../datos/cliente';
import type { DetalleFit } from '../datos/fit';
import type { Actividad } from '../datos/modelo';
import { escribeRuta, useRuta } from '../estado/ruta';
import { simplifica } from '../estado/filtros';
import {
  con,
  escribeVelocidad,
  fechaLarga,
  horaCorta,
  km,
  modoVelocidad,
  num,
  reloj,
  UNIDAD_VELOCIDAD,
  valorVelocidad,
  velocidad,
  SIN_DATOS,
} from '../formato';
import { quienSale, useAjustes } from '../ui/ajustes';
import { colorDeporte, fondoEscena } from '../ui/colores';
import { Figura } from '../ui/Figura';
import { eje, Grafica, type Color } from '../ui/Grafica';
import { Panel, Vacio } from '../ui/Piezas';

type Estado = { fase: 'leyendo'; mensaje: string } | { fase: 'error'; mensaje: string } | { fase: 'listo'; detalle: DetalleFit | null };

function useDetalle(cliente: ClienteDatos, inicioUtc: number | null): Estado {
  const [estado, setEstado] = useState<Estado>(
    inicioUtc === null ? { fase: 'listo', detalle: null } : { fase: 'leyendo', mensaje: 'Buscando el registro del reloj' },
  );
  useEffect(() => {
    if (inicioUtc === null) return;
    let vigente = true;
    cliente
      .pide('leeFit', inicioUtc, (p) => {
        if (vigente) setEstado({ fase: 'leyendo', mensaje: `${p.mensaje} (${num(p.fraccion * 100)} %)` });
      })
      .then(
        (detalle) => {
          if (vigente) setEstado({ fase: 'listo', detalle });
        },
        (error: unknown) => {
          if (vigente) setEstado({ fase: 'error', mensaje: error instanceof Error ? error.message : 'Error de lectura.' });
        },
      );
    return () => {
      vigente = false;
    };
  }, [cliente, inicioUtc]);
  return estado;
}

function Metricas({ a }: { a: Actividad }) {
  const filas: [string, string][] = [
    ['Distancia', km(a.distancia, 2)],
    ['Duración', reloj(a.duracion)],
    [modoVelocidad(a.deporte) === 'velocidad' ? 'Velocidad media' : 'Ritmo medio', velocidad(a.velocidadMedia, a.deporte)],
    ['Pulso medio', con(a.pulsoMedio, 'ppm')],
    ['Desnivel positivo', con(a.subida, 'm')],
    ['Calorías', con(a.kcal, 'kcal')],
    ['Tiempo en movimiento', reloj(a.movimiento)],
    ['Tiempo transcurrido', reloj(a.transcurrido)],
    [modoVelocidad(a.deporte) === 'velocidad' ? 'Velocidad máxima' : 'Mejor ritmo', velocidad(a.velocidadMaxima, a.deporte)],
    ['Pulso máximo', con(a.pulsoMaximo, 'ppm')],
    ['Desnivel negativo', con(a.bajada, 'm')],
    ['Cadencia media', con(a.cadencia, 'pasos/min')],
    ['Pasos', num(a.pasos)],
  ];
  return (
    <dl className="metricas">
      {filas.map(([nombre, valor]) => (
        <div key={nombre}>
          <dt>{nombre}</dt>
          <dd className={valor === SIN_DATOS ? 'nota' : undefined}>{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Por debajo de esta velocidad (m/s) se considera parado: el ritmo tendería a infinito. */
const PARADO = 0.3;

function percentil(valores: readonly (number | null)[], p: number): number | undefined {
  const orden = valores.filter((v) => v !== null).sort((a, b) => a - b);
  return orden[Math.floor((orden.length - 1) * p)];
}

function Registro({ detalle, actividad }: { detalle: DetalleFit; actividad: Actividad }) {
  const { muestras: m } = detalle;
  const [indice, setIndice] = useState(0);
  const grafica = useRef<EChartsType | null>(null);
  const modo = modoVelocidad(actividad.deporte);
  const trazado = useMemo(() => proyecta(m.lat, m.lon), [m]);
  const trazo = useMemo(() => (trazado ? trazoSvg(trazado.puntos) : ''), [trazado]);

  const series = useMemo(() => {
    const ritmo = m.velocidad.map((v) =>
      v === null || (modo !== 'velocidad' && v < PARADO) ? null : valorVelocidad(v, modo),
    );
    return [
      { nombre: 'Pulso', unidad: 'ppm', valores: m.pulso, escribe: (v: number) => con(v, 'ppm'), eje: (v: number) => num(v), invertido: false, max: undefined },
      {
        nombre: modo === 'velocidad' ? 'Velocidad' : 'Ritmo',
        unidad: UNIDAD_VELOCIDAD[modo],
        valores: ritmo,
        escribe: (v: number) => escribeVelocidad(v, modo),
        eje: (v: number) => (modo === 'velocidad' ? num(v) : reloj(v)),
        invertido: modo !== 'velocidad',
        // Un semáforo no debe aplastar el resto de la gráfica.
        max: modo === 'velocidad' ? undefined : (percentil(ritmo, 0.98) ?? 0) * 1.05,
      },
      { nombre: 'Altitud', unidad: 'm', valores: m.altitud, escribe: (v: number) => con(v, 'm'), eje: (v: number) => num(v), invertido: false, max: undefined },
    ].filter((s) => s.valores.some((v) => v !== null));
  }, [m, modo]);

  const ALTO = 130;
  const opcion = useCallback(
    (color: Color) => ({
      // Tres gráficas apiladas, cada una con su propio eje, que comparten el tiempo.
      grid: series.map((_, i) => ({ left: 52, right: 12, top: 28 + i * (ALTO + 40), height: ALTO })),
      xAxis: series.map((_, i) => ({
        type: 'value',
        gridIndex: i,
        min: 0,
        max: 'dataMax',
        ...eje(color),
        splitLine: { show: false },
        axisLabel: { ...eje(color).axisLabel, show: i === series.length - 1, formatter: (v: number) => reloj(v) },
        axisPointer: { show: true, label: { show: false }, lineStyle: { color: color('texto'), type: 'solid' } },
      })),
      yAxis: series.map((s, i) => ({
        type: 'value',
        gridIndex: i,
        scale: true,
        inverse: s.invertido,
        max: s.max,
        splitNumber: 3,
        ...eje(color),
        axisLabel: { ...eje(color).axisLabel, formatter: s.eje },
        axisLine: { show: false, onZero: false },
      })),
      axisPointer: { link: [{ xAxisIndex: 'all' }], triggerOn: 'mousemove|click' },
      tooltip: { trigger: 'axis', showContent: false },
      series: series.map((s, i) => ({
        type: 'line',
        xAxisIndex: i,
        yAxisIndex: i,
        showSymbol: false,
        sampling: 'lttb',
        lineStyle: { width: 1.8, color: color(actividad.deporte) },
        itemStyle: { color: color(actividad.deporte) },
        data: m.t.map((t, j) => [t, s.valores[j]]),
      })),
    }),
    [actividad.deporte, m, series],
  );

  const alCrear = useCallback(
    (g: EChartsType) => {
      grafica.current = g;
      const alMover = (e: unknown) => {
        const valor = (e as { axesInfo?: { value: number }[] }).axesInfo?.[0]?.value;
        if (valor !== undefined) setIndice(masCercano(m.t, valor));
      };
      g.on('updateAxisPointer', alMover);
      return () => {
        grafica.current = null;
        if (!g.isDisposed()) g.off('updateAxisPointer', alMover);
      };
    },
    [m],
  );

  if (m.t.length < 2) return <Vacio>El registro del reloj no tiene muestras.</Vacio>;
  const posicion = trazado?.puntos[indice];
  const inicio = trazado?.puntos.find((p) => p !== null);
  const lecturas: [string, string][] = [
    ['Tiempo', reloj(m.t[indice] ?? 0)],
    ['Distancia', km(m.distancia[indice] ?? null, 2)],
    ...series.map((s): [string, string] => {
      const v = s.valores[indice] ?? null;
      return [s.nombre, v === null ? SIN_DATOS : s.escribe(v)];
    }),
  ];

  return (
    <div className="registro">
      <Panel titulo="Recorrido" nota={trazado ? 'Sin mapa de fondo, para no revelar la zona a terceros' : undefined}>
        {trazado ? (
          <svg
            className="recorrido"
            viewBox={`-14 -14 ${(trazado.ancho + 28).toFixed(1)} ${(trazado.alto + 28).toFixed(1)}`}
            role="img"
            aria-label="Forma del recorrido"
          >
            <path d={trazo} style={{ stroke: colorDeporte(actividad.deporte) }} />
            {inicio && <circle cx={inicio[0]} cy={inicio[1]} r={5} className="recorrido-inicio" />}
            {posicion && <circle cx={posicion[0]} cy={posicion[1]} r={8} className="recorrido-cursor" />}
          </svg>
        ) : (
          <Vacio>Esta actividad no tiene GPS.</Vacio>
        )}
      </Panel>
      <Panel titulo="Pulso, ritmo y altitud">
        <dl className="lecturas">
          {lecturas.map(([nombre, valor]) => (
            <div key={nombre}>
              <dt>{nombre}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
        {series.length === 0 ? (
          <Vacio>El registro no tiene pulso, ritmo ni altitud.</Vacio>
        ) : (
          <div className="apiladas">
            {series.map((s, i) => (
              <span key={s.nombre} className="nota" style={{ top: i * (ALTO + 40) }}>
                {s.nombre} ({s.unidad})
              </span>
            ))}
            <Grafica
              etiqueta={`${series.map((s) => s.nombre).join(', ')} a lo largo de la actividad`}
              opcion={opcion}
              alto={series.length * (ALTO + 40) + 20}
              alCrear={alCrear}
            />
          </div>
        )}
        <label className="campo">
          <span>Recorrer la actividad</span>
          <input
            type="range"
            min={0}
            max={m.t.length - 1}
            value={indice}
            aria-valuetext={lecturas.map((l) => l.join(' ')).join(', ')}
            onChange={(e) => {
              const i = e.target.valueAsNumber;
              setIndice(i);
              grafica.current?.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: i });
            }}
          />
        </label>
      </Panel>
    </div>
  );
}

function nombreZona(i: number, limites: number[] | null): string {
  const nombre = i === 0 ? 'Bajo la zona 1' : i === 6 ? 'Sobre la zona 5' : `Zona ${i}`;
  if (!limites) return nombre;
  const desde = i === 0 ? null : limites[i - 1];
  const hasta = limites[i];
  if (hasta === undefined) return desde ? `${nombre} (más de ${desde} ppm)` : nombre;
  return desde ? `${nombre} (${desde + 1}–${hasta} ppm)` : `${nombre} (hasta ${hasta} ppm)`;
}

function Zonas({ segundos, limites }: { segundos: number[]; limites: number[] | null }) {
  const total = segundos.reduce((a, b) => a + b, 0);
  const maximo = Math.max(...segundos);
  return (
    <ul className="barras zonas">
      {segundos.map((s, i) => (
        <li key={i}>
          <span>{nombreZona(i, limites)}</span>
          <span className="barra">
            <span style={{ width: `${(s / maximo) * 100}%`, background: 'var(--calor-2)' }} />
          </span>
          <span className="barra-valor">
            {reloj(s)} <span className="nota">{num((s / total) * 100)} %</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Vueltas({ detalle, actividad }: { detalle: DetalleFit; actividad: Actividad }) {
  if (detalle.vueltas.length === 0) return <Vacio>El registro no tiene vueltas.</Vacio>;
  return (
    <div className="desplazable" tabIndex={0} role="region" aria-label="Tabla de vueltas">
      <table>
        <thead>
          <tr>
            {['Vuelta', 'Tiempo', 'Distancia', modoVelocidad(actividad.deporte) === 'velocidad' ? 'Velocidad' : 'Ritmo', 'Pulso medio', 'Pulso máximo'].map((t) => (
              <th key={t} scope="col">{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {detalle.vueltas.map((v, i) => (
            <tr key={i}>
              <th scope="row">{i + 1}</th>
              <td>{reloj(v.duracion)}</td>
              <td>{km(v.distancia, 2)}</td>
              <td>{velocidad(v.velocidad, actividad.deporte)}</td>
              <td>{con(v.pulsoMedio, 'ppm')}</td>
              <td>{con(v.pulsoMaximo, 'ppm')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Originales({ actividad }: { actividad: Actividad }) {
  const [busca, setBusca] = useState('');
  const campos = Object.entries(actividad.original)
    .map(([campo, valor]) => [campo, typeof valor === 'string' ? valor : JSON.stringify(valor)] as const)
    .filter(([campo, valor]) => simplifica(`${campo} ${valor}`).includes(simplifica(busca)));
  return (
    <>
      <label className="campo">
        <span>Buscar un campo</span>
        <input type="search" value={busca} onChange={(e) => { setBusca(e.target.value); }} />
      </label>
      <div className="desplazable originales" tabIndex={0} role="region" aria-label="Campos originales">
        <table>
          <thead>
            <tr>
              <th scope="col">Campo</th>
              <th scope="col">Valor</th>
            </tr>
          </thead>
          <tbody>
            {campos.map(([campo, valor]) => (
              <tr key={campo}>
                <th scope="row">{campo}</th>
                <td>{valor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function Ficha({ actividad: a, cliente }: { actividad: Actividad; cliente: ClienteDatos }) {
  const { filtros } = useRuta();
  const { elenco } = useAjustes();
  const papel = papelDe(a);
  const ejercicios = useMemo(() => movimientosDe([a]).lista, [a]);
  const titulo = useRef<HTMLHeadingElement>(null);
  const estado = useDetalle(cliente, a.inicioUtc);
  const detalle = estado.fase === 'listo' ? estado.detalle : null;
  const zonas = detalle?.zonas ?? (a.zonas && { segundos: a.zonas, limites: null });

  useEffect(() => {
    window.scrollTo(0, 0);
    titulo.current?.focus({ preventScroll: true });
  }, []);

  return (
    <article className="ficha">
      <header className="banda" style={{ background: fondoEscena(papel.figura) }}>
        <div className="banda-texto">
        <a href={escribeRuta('actividades', null, filtros)}>Todas las actividades</a>
        <h1 ref={titulo} tabIndex={-1}>
          {a.nombre ?? 'Actividad sin nombre'}
        </h1>
        <p>
          {papel.nombre}, {fechaLarga(a.inicioLocal)}, {horaCorta(a.inicioLocal)}
        </p>
        </div>
        <Figura className="banda-figura" ejercicio={ejercicios[0]?.figura ?? gestoDe(papel.figura)} reparto={quienSale(elenco, a.inicioLocal / 60_000)} />
      </header>
      <Metricas a={a} />
      {a.velocidadCuadra === false && (
        <p className="avisos">
          La velocidad media de esta actividad no cuadra con su distancia y su duración. Compruébala en Garmin Connect.
        </p>
      )}
      {estado.fase === 'leyendo' && (
        <p className="vacio" role="status">
          {estado.mensaje}…
        </p>
      )}
      {estado.fase === 'error' && (
        <p className="error" role="alert">
          {estado.mensaje}
        </p>
      )}
      {estado.fase === 'listo' &&
        (detalle ? (
          <Registro detalle={detalle} actividad={a} />
        ) : (
          <Vacio>El ZIP no incluye el registro del reloj de esta actividad: no hay recorrido, gráficas ni vueltas.</Vacio>
        ))}
      <div className="rejilla">
        {ejercicios.length > 0 && (
          <Panel titulo="Ejercicios" nota="Los que reconoció el reloj">
            <div className="desplazable" tabIndex={0} role="region" aria-label="Tabla de ejercicios">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Ejercicio</th>
                    <th scope="col">Series</th>
                    <th scope="col">Repeticiones</th>
                  </tr>
                </thead>
                <tbody>
                  {ejercicios.map((e) => (
                    <tr key={e.clave}>
                      <td>{e.nombre}</td>
                      <td>{e.series === 0 ? SIN_DATOS : num(e.series)}</td>
                      <td>{e.reps === null ? SIN_DATOS : num(e.reps)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )}
        <Panel titulo="Zonas de pulso">
          {zonas ? <Zonas {...zonas} /> : <Vacio>Sin datos de pulso.</Vacio>}
        </Panel>
        {detalle && (
          <Panel titulo="Vueltas">
            <Vueltas detalle={detalle} actividad={a} />
          </Panel>
        )}
        <div className="ancho">
          <Panel titulo="Campos originales" nota="Tal como vienen en la exportación, sin convertir unidades">
            <Originales actividad={a} />
          </Panel>
        </div>
      </div>
    </article>
  );
}
