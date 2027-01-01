import { useCallback, useMemo, useState } from 'react';
import {
  acumulado,
  CLAVES_METRICA,
  diasDelMes,
  limitesMes,
  mediaMovil,
  mesesDe,
  mesUnico,
  METRICAS,
  porDiaYHora,
  porMesYDeporte,
  suma,
  type ClaveMetrica,
} from '../calculo/resumen';
import { DEPORTES, type ClaveDeporte } from '../datos/deportes';
import type { Actividad } from '../datos/modelo';
import { deportesDe, filtra, type Filtros } from '../estado/filtros';
import { cambiaFiltros, escribeRuta, useRuta } from '../estado/ruta';
import {
  con,
  DIAS_SEMANA,
  escribeVelocidad,
  fechaCorta,
  MESES,
  NOMBRES_MES,
  modoVelocidad,
  num,
  reloj,
  SIN_DATOS,
  valorVelocidad,
} from '../formato';
import { colorDeporte } from '../ui/colores';
import type { EChartsType } from 'echarts/core';
import { aviso, eje, Grafica, TablaDatos, type Color } from '../ui/Grafica';
import { Leyenda, Marca, Panel, Segmentos, Selector, Vacio } from '../ui/Piezas';
import type { PropsVista } from './tipos';

const escribeMetrica = (v: number | null, m: ClaveMetrica) =>
  METRICAS[m].unidad ? con(v, METRICAS[m].unidad, METRICAS[m].decimales) : num(v);

/** Nombre de un mes AAAA-MM o de un día AAAA-MM-DD. */
function nombreMes(mes: string, conAnio: boolean): string {
  if (mes.length > 7) return conAnio ? fechaCorta(Date.parse(mes)) : String(Number(mes.slice(8)));
  const nombre = MESES[Number(mes.slice(5)) - 1] ?? mes;
  return conAnio ? `${nombre} ${mes.slice(2, 4)}` : nombre;
}

function Mensual({ actividades, anio, mes, metrica }: { actividades: Actividad[]; anio: number | 'todos'; mes: string | null; metrica: ClaveMetrica }) {
  const deportes = useMemo(() => deportesDe(actividades), [actividades]);
  const meses = useMemo(() => (mes === null ? mesesDe(actividades, anio) : diasDelMes(mes)), [actividades, anio, mes]);
  const valores = useMemo(() => porMesYDeporte(actividades, metrica, meses), [actividades, metrica, meses]);

  /** Última serie con datos de cada columna: la única con las esquinas redondeadas. */
  const cima = useMemo(
    () => meses.map((_, i) => deportes.findLastIndex((d) => (valores.get(d)?.[i] ?? 0) > 0)),
    [deportes, meses, valores],
  );

  // Pulsar en cualquier punto de la columna abre ese mes, día a día.
  const alCrear = useCallback(
    (g: EChartsType) => {
      if (mes !== null) return undefined;
      const zr = g.getZr();
      const alPulsar = (e: { offsetX: number; offsetY: number }) => {
        const punto = [e.offsetX, e.offsetY];
        if (!g.containPixel('grid', punto)) return;
        const elegido = meses[Math.round(g.convertFromPixel('grid', punto)[0] ?? -1)];
        if (elegido) cambiaFiltros({ anio: Number(elegido.slice(0, 4)), ...limitesMes(elegido) }, true);
      };
      zr.on('click', alPulsar);
      return () => {
        zr.off('click', alPulsar);
      };
    },
    [mes, meses],
  );

  const opcion = useCallback(
    (color: Color) => ({
      grid: { left: 8, right: 8, top: 16, bottom: 4, containLabel: true },
      xAxis: { type: 'category', data: meses.map((m) => nombreMes(m, anio === 'todos')), ...eje(color), splitLine: { show: false } },
      yAxis: { type: 'value', ...eje(color) },
      tooltip: {
        ...aviso(color),
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: color('linea'), opacity: 0.5 } },
        formatter: (puntos: { dataIndex: number }[]) => {
          const i = puntos[0]?.dataIndex ?? 0;
          const lineas = deportes.flatMap((d) => {
            const v = valores.get(d)?.[i] ?? null;
            return v === null ? [] : [`${DEPORTES[d]}: ${escribeMetrica(v, metrica)}`];
          });
          const hay = deportes.flatMap((d) => valores.get(d)?.[i] ?? []);
          const total = hay.length > 1 ? [`Total: ${escribeMetrica(hay.reduce((a, b) => a + b, 0), metrica)}`] : [];
          return [nombreMes(meses[i] ?? '', true), ...(lineas.length > 0 ? lineas : [SIN_DATOS]), ...total].join('\n');
        },
      },
      series: deportes.map((d, s) => ({
        id: d,
        type: 'bar',
        emphasis: { focus: 'series' },
        animationDelay: (i: number) => i * 30,
        name: DEPORTES[d],
        stack: 'total',
        barMaxWidth: 52,
        barCategoryGap: '28%',
        data: valores.get(d)?.map((value, i) => ({
          value,
          itemStyle: { borderRadius: cima[i] === s ? [10, 10, 0, 0] : 0 },
        })),
        itemStyle: { color: color(d), borderColor: color('superficie'), borderWidth: 1.5 },
      })),
    }),
    [anio, cima, deportes, meses, metrica, valores],
  );

  return (
    <>
      <Leyenda deportes={deportes} />
      <Grafica
        etiqueta={`${METRICAS[metrica].nombre} por ${mes === null ? 'mes' : 'día'} y deporte`}
        opcion={opcion}
        alto={340}
        alCrear={alCrear}
      />
      <TablaDatos
        titulo={`${METRICAS[metrica].nombre} por mes y deporte`}
        columnas={[mes === null ? 'Mes' : 'Día', ...deportes.map((d) => DEPORTES[d])]}
        filas={meses.map((m, i) => [
          nombreMes(m, true),
          ...deportes.map((d) => escribeMetrica(valores.get(d)?.[i] ?? null, metrica)),
        ])}
      />
    </>
  );
}

/** Curva del total que llevas cada día, con el año anterior de fondo si lo hay. */
function Acumulado({ datos, filtros, metrica }: { datos: Actividad[]; filtros: Filtros & { anio: number }; metrica: ClaveMetrica }) {
  const { anio } = filtros;
  const [suyo, previo] = useMemo(
    () =>
      [anio, anio - 1].map((a) =>
        acumulado(filtra(datos, { ...filtros, anio: a, desde: null, hasta: null }), metrica, a),
      ) as [number[], number[]],
    [anio, datos, filtros, metrica],
  );
  const opcion = useCallback(
    (color: Color) => {
      const dia = (i: number) => Date.UTC(anio, 0, 1 + i);
      const linea = (id: string, valores: number[], tono: string) => ({
        id,
        type: 'line',
        showSymbol: false,
        // La curva avanza a saltos: así no se dibuja un total que no existió.
        step: 'end',
        lineStyle: { width: id === 'suyo' ? 3.5 : 2, color: color(tono), cap: 'round' },
        itemStyle: { color: color(tono) },
        data: valores.map((v, i) => [dia(i), v]),
      });
      return {
        grid: { left: 8, right: 16, top: 16, bottom: 4, containLabel: true },
        xAxis: {
          type: 'time',
          min: dia(0),
          max: Date.UTC(anio, 11, 31),
          ...eje(color),
          splitLine: { show: false },
          axisLabel: { ...eje(color).axisLabel, formatter: (v: number) => MESES[new Date(v).getUTCMonth()] ?? '' },
        },
        yAxis: { type: 'value', ...eje(color), axisLabel: { ...eje(color).axisLabel, formatter: (v: number) => num(v) } },
        tooltip: {
          ...aviso(color),
          trigger: 'axis',
          formatter: (puntos: { dataIndex: number }[]) => {
            const i = puntos[0]?.dataIndex ?? 0;
            const escribe = (a: number, v: number[]) =>
              v[i] === undefined ? [] : [`${a}: ${escribeMetrica(v[i], metrica)}`];
            return [fechaCorta(dia(i)).slice(0, 5), ...escribe(anio, suyo), ...escribe(anio - 1, previo)].join('\n');
          },
        },
        series: [
          ...(previo.length > 0 ? [linea('previo', previo, 'borde')] : []),
          {
            ...linea('suyo', suyo, 'dato'),
            areaStyle: {
              color: {
                type: 'linear',
                x: 0,
                y: 0,
                x2: 0,
                y2: 1,
                colorStops: [
                  { offset: 0, color: color('dato-suave') },
                  { offset: 1, color: color('dato-nada') },
                ],
              },
            },
          },
        ],
      };
    },
    [anio, metrica, previo, suyo],
  );
  if (suyo.length === 0) return <Vacio>Ninguna actividad cumple estos filtros.</Vacio>;
  const finDeMes = (v: number[], m: number) => v[Math.round((Date.UTC(anio, m + 1, 0) - Date.UTC(anio, 0, 1)) / 86_400_000)] ?? null;
  return (
    <>
      {previo.length > 0 && (
        <ul className="leyenda">
          <li>
            <span className="marca" style={{ background: 'var(--dato)' }} aria-hidden="true" />
            {anio}
          </li>
          <li>
            <span className="marca" style={{ background: 'var(--borde)' }} aria-hidden="true" />
            {anio - 1}
          </li>
        </ul>
      )}
      <Grafica etiqueta={`${METRICAS[metrica].nombre}, total acumulado en ${anio}`} opcion={opcion} alto={280} />
      <TablaDatos
        titulo="Total a fin de mes"
        columnas={['Hasta fin de', String(anio), ...(previo.length > 0 ? [String(anio - 1)] : [])]}
        filas={MESES.map((m, i) => [
          m,
          escribeMetrica(finDeMes(suyo, i), metrica),
          ...(previo.length > 0 ? [escribeMetrica(finDeMes(previo, i), metrica)] : []),
        ])}
      />
    </>
  );
}

function Reparto({ actividades, metrica }: { actividades: Actividad[]; metrica: ClaveMetrica }) {
  const filas = deportesDe(actividades)
    .map((d) => ({ d, v: suma(actividades.filter((a) => a.deporte === d), metrica) }))
    .sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
  const maximo = Math.max(1e-9, ...filas.map((f) => f.v ?? 0));
  const total = filas.reduce((s, f) => s + (f.v ?? 0), 0);
  return (
    <ul className="barras">
      {filas.map(({ d, v }) => (
        <li key={d}>
          <span>{DEPORTES[d]}</span>
          <span className="barra">
            <span style={{ width: `${((v ?? 0) / maximo) * 100}%`, background: colorDeporte(d) }} />
          </span>
          <span className="barra-valor">
            {escribeMetrica(v, metrica)}
            {v !== null && total > 0 && <span className="nota"> {num((v / total) * 100)} %</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Calor({ actividades }: { actividades: Actividad[] }) {
  const tabla = useMemo(() => porDiaYHora(actividades), [actividades]);
  const maximo = Math.max(1, ...tabla.flat());
  const opcion = useCallback(
    (color: Color) => ({
      grid: { left: 4, right: 8, top: 8, bottom: 4, containLabel: true },
      xAxis: { type: 'category', data: Array.from({ length: 24 }, (_, h) => `${h} h`), ...eje(color), splitLine: { show: false } },
      yAxis: { type: 'category', inverse: true, data: DIAS_SEMANA.map((d) => d.slice(0, 3)), ...eje(color), splitLine: { show: false } },
      visualMap: { show: false, min: 1, max: maximo, inRange: { color: [color('calor-1'), color('calor-2'), color('calor-3')] } },
      tooltip: {
        ...aviso(color),
        formatter: ({ value: [h, d, n] }: { value: [number, number, number] }) =>
          `${DIAS_SEMANA[d] ?? ''}, de ${h} a ${h + 1} h\n${num(n)} ${n === 1 ? 'actividad' : 'actividades'}`,
      },
      series: [
        {
          type: 'heatmap',
          data: tabla.flatMap((fila, d) => fila.flatMap((n, h) => (n > 0 ? [[h, d, n]] : []))),
          itemStyle: { borderColor: color('superficie'), borderWidth: 3, borderRadius: 7 },
        },
      ],
    }),
    [maximo, tabla],
  );
  return (
    <>
      <Grafica etiqueta="Número de actividades por día de la semana y hora de inicio" opcion={opcion} alto={270} />
      <p className="escala">
        <span>1</span>
        <span className="escala-color" aria-hidden="true" />
        <span>{num(maximo)} actividades</span>
      </p>
      <TablaDatos
        titulo="Actividades por día y hora"
        columnas={['Día y hora', 'Actividades']}
        filas={tabla.flatMap((fila, d) =>
          fila.flatMap((n, h) => (n > 0 ? [[`${DIAS_SEMANA[d] ?? ''}, ${h} h`, num(n)]] : [])),
        )}
      />
    </>
  );
}

const PROGRESO = {
  velocidad: 'Ritmo o velocidad',
  distancia: 'Distancia',
  duracion: 'Duración',
  pulso: 'Pulso medio',
} as const;
type ClaveProgreso = keyof typeof PROGRESO;

function medida(clave: ClaveProgreso, deporte: ClaveDeporte) {
  const modo = modoVelocidad(deporte);
  switch (clave) {
    case 'velocidad':
      return {
        valor: (a: Actividad) => (a.velocidadMedia ? valorVelocidad(a.velocidadMedia, modo) : null),
        escribe: (v: number) => escribeVelocidad(v, modo),
        eje: (v: number) => (modo === 'velocidad' ? num(v) : reloj(v)),
        // En ritmo, menos es más rápido: se invierte para que mejorar sea subir.
        invertido: modo !== 'velocidad',
      };
    case 'distancia':
      return {
        valor: (a: Actividad) => (a.distancia === null ? null : a.distancia / 1000),
        escribe: (v: number) => con(v, 'km', 1),
        eje: (v: number) => num(v, v % 1 === 0 ? 0 : 1),
        invertido: false,
      };
    case 'duracion':
      return {
        valor: (a: Actividad) => (a.duracion === null ? null : a.duracion / 60),
        escribe: (v: number) => con(v, 'min'),
        eje: (v: number) => num(v),
        invertido: false,
      };
    case 'pulso':
      return {
        valor: (a: Actividad) => a.pulsoMedio,
        escribe: (v: number) => con(v, 'ppm'),
        eje: (v: number) => num(v),
        invertido: false,
      };
  }
}

function Progreso({ actividades, deporte, clave }: { actividades: Actividad[]; deporte: ClaveDeporte; clave: ClaveProgreso }) {
  const m = useMemo(() => medida(clave, deporte), [clave, deporte]);
  const puntos = useMemo(
    () =>
      actividades.flatMap((a) => {
        const v = a.deporte === deporte ? m.valor(a) : null;
        return v === null ? [] : [{ a, v }];
      }),
    [actividades, deporte, m],
  );
  const media = useMemo(() => mediaMovil(puntos.map((p) => p.v), 5), [puntos]);

  const corto = (puntos.at(-1)?.a.inicioLocal ?? 0) - (puntos[0]?.a.inicioLocal ?? 0) < 62 * 86_400_000;
  const { filtros: crudos } = useRuta();
  // Pulsar cerca de un punto abre la ficha de esa actividad.
  const alCrear = useCallback(
    (g: EChartsType) => {
      const alPulsar = (e: { seriesType?: string; dataIndex?: number }) => {
        const p = e.seriesType === 'scatter' ? puntos[e.dataIndex ?? -1] : undefined;
        if (p) window.location.hash = escribeRuta('graficas', p.a.id, crudos);
      };
      g.on('click', alPulsar);
      return () => {
        g.off('click', alPulsar);
      };
    },
    [crudos, puntos],
  );

  const opcion = useCallback(
    (color: Color) => ({
      grid: { left: 8, right: 16, top: 16, bottom: 4, containLabel: true },
      xAxis: {
        type: 'time',
        ...eje(color),
        splitLine: { show: false },
        axisLabel: {
          ...eje(color).axisLabel,
          formatter: (v: number) => {
            const f = new Date(v);
            const nombre = MESES[f.getUTCMonth()] ?? '';
            return corto ? `${f.getUTCDate()} ${nombre}` : nombre;
          },
        },
      },
      yAxis: {
        type: 'value',
        scale: true,
        inverse: m.invertido,
        ...eje(color),
        axisLabel: { ...eje(color).axisLabel, formatter: m.eje },
        axisLine: { show: false, onZero: false },
      },
      tooltip: {
        ...aviso(color),
        trigger: 'axis',
        formatter: (lista: { dataIndex: number }[]) => {
          const i = lista[0]?.dataIndex ?? 0;
          const p = puntos[i];
          if (!p) return '';
          return `${fechaCorta(p.a.inicioLocal)}\n${m.escribe(p.v)}\nMedia de 5: ${m.escribe(media[i] ?? p.v)}`;
        },
      },
      series: [
        {
          type: 'scatter',
          symbolSize: 12,
          itemStyle: { color: color(deporte), opacity: 0.45 },
          emphasis: { scale: 1.6, itemStyle: { opacity: 1 } },
          data: puntos.map((p) => [p.a.inicioLocal, p.v]),
        },
        {
          type: 'line',
          showSymbol: false,
          smooth: 0.35,
          smoothMonotone: 'x',
          // La línea no tapa los puntos al pulsar.
          silent: true,
          lineStyle: { width: 4, color: color(deporte), cap: 'round' },
          itemStyle: { color: color(deporte) },
          data: puntos.map((p, i) => [p.a.inicioLocal, media[i]]),
        },
      ],
    }),
    [corto, deporte, m, media, puntos],
  );

  if (puntos.length === 0) return <Vacio>{DEPORTES[deporte]} no tiene este dato en el periodo elegido.</Vacio>;
  return (
    <>
      <Grafica etiqueta={`${PROGRESO[clave]} de ${DEPORTES[deporte]} a lo largo del tiempo`} opcion={opcion} alCrear={alCrear} />
      <TablaDatos
        titulo={`${PROGRESO[clave]} de ${DEPORTES[deporte]}`}
        columnas={['Fecha', PROGRESO[clave], 'Media de 5']}
        filas={puntos.map((p, i) => [fechaCorta(p.a.inicioLocal), m.escribe(p.v), m.escribe(media[i] ?? p.v)])}
      />
    </>
  );
}

export default function Graficas({ datos, actividades, filtros }: PropsVista) {
  const [metrica, setMetrica] = useState<ClaveMetrica>('horas');
  const [elegido, setElegido] = useState<ClaveDeporte>('carrera');
  const [clave, setClave] = useState<ClaveProgreso>('velocidad');
  const mes = mesUnico(filtros.desde, filtros.hasta);
  const { anio } = filtros;
  const deAnio = useMemo(() => (typeof anio === 'number' ? { ...filtros, anio } : null), [anio, filtros]);
  const deportes = deportesDe(actividades);
  const deporte = deportes.includes(elegido) ? elegido : deportes[0];

  if (deporte === undefined) return <Vacio>Ninguna actividad cumple estos filtros.</Vacio>;
  return (
    <div className="rejilla">
      <div className="ancho">
        <Panel
          titulo={mes === null ? 'Mes a mes' : `${NOMBRES_MES[Number(mes.slice(5)) - 1] ?? ''}, día a día`}
          nota={mes === null ? 'Pulsa un mes para verlo por días' : undefined}
          control={
            <Segmentos
              etiqueta="Métrica"
              valor={metrica}
              opciones={CLAVES_METRICA.map((m) => [m, METRICAS[m].nombre] as const)}
              alCambiar={setMetrica}
            />
          }
        >
          {mes !== null && (
            <button
              type="button"
              className="boton suave volver"
              onClick={() => {
                cambiaFiltros({ desde: null, hasta: null }, true);
              }}
            >
              ← Todo el año
            </button>
          )}
          <Mensual actividades={actividades} anio={filtros.anio} mes={mes} metrica={metrica} />
        </Panel>
      </div>
      <Panel titulo="Reparto por deporte" nota={`Según la métrica elegida: ${METRICAS[metrica].nombre.toLowerCase()}`}>
        <Reparto actividades={actividades} metrica={metrica} />
      </Panel>
      <Panel titulo="Cuándo entrenas" nota="Por hora local de inicio">
        <Calor actividades={actividades} />
      </Panel>
      {deAnio && (
        <div className="ancho">
          <Panel titulo="Cómo creció tu año" nota={`${METRICAS[metrica].nombre}, total acumulado día a día`}>
            <Acumulado datos={datos.actividades} filtros={deAnio} metrica={metrica} />
          </Panel>
        </div>
      )}
      <div className="ancho">
        <Panel
          titulo="Progreso por deporte"
          nota={
            <>
              <Marca deporte={deporte} /> Cada punto es una actividad: púlsalo para abrirla. La línea es la media de las últimas 5
              {clave === 'velocidad' && modoVelocidad(deporte) !== 'velocidad' && '. Más arriba es más rápido'}.
            </>
          }
          control={
            <div className="controles">
              <Selector
                etiqueta="Deporte"
                valor={deporte}
                opciones={deportes.map((d) => [d, DEPORTES[d]] as const)}
                alCambiar={setElegido}
              />
              <Segmentos
                etiqueta="Medida"
                valor={clave}
                opciones={(Object.keys(PROGRESO) as ClaveProgreso[]).map((c) => [c, PROGRESO[c]] as const)}
                alCambiar={setClave}
              />
            </div>
          }
        >
          <Progreso actividades={actividades} deporte={deporte} clave={clave} />
        </Panel>
      </div>
    </div>
  );
}
