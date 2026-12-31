import { useCallback, useMemo, useState } from 'react';
import {
  CLAVES_METRICA,
  mediaMovil,
  mesesDe,
  METRICAS,
  porDiaYHora,
  porMesYDeporte,
  suma,
  type ClaveMetrica,
} from '../calculo/resumen';
import { DEPORTES, type ClaveDeporte } from '../datos/deportes';
import type { Actividad } from '../datos/modelo';
import { deportesDe } from '../estado/filtros';
import {
  con,
  DIAS_SEMANA,
  escribeVelocidad,
  fechaCorta,
  MESES,
  modoVelocidad,
  num,
  reloj,
  SIN_DATOS,
  valorVelocidad,
} from '../formato';
import { colorDeporte } from '../ui/colores';
import { aviso, eje, Grafica, TablaDatos, type Color } from '../ui/Grafica';
import { Leyenda, Marca, Panel, Selector, Vacio } from '../ui/Piezas';
import type { PropsVista } from './tipos';

const escribeMetrica = (v: number | null, m: ClaveMetrica) =>
  METRICAS[m].unidad ? con(v, METRICAS[m].unidad, METRICAS[m].decimales) : num(v);

function nombreMes(mes: string, conAnio: boolean): string {
  const nombre = MESES[Number(mes.slice(5)) - 1] ?? mes;
  return conAnio ? `${nombre} ${mes.slice(2, 4)}` : nombre;
}

function Mensual({ actividades, anio, metrica }: { actividades: Actividad[]; anio: number | 'todos'; metrica: ClaveMetrica }) {
  const deportes = useMemo(() => deportesDe(actividades), [actividades]);
  const meses = useMemo(() => mesesDe(actividades, anio), [actividades, anio]);
  const valores = useMemo(() => porMesYDeporte(actividades, metrica, meses), [actividades, metrica, meses]);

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
          return [nombreMes(meses[i] ?? '', true), ...(lineas.length > 0 ? lineas : [SIN_DATOS])].join('\n');
        },
      },
      series: deportes.map((d) => ({
        type: 'bar',
        name: DEPORTES[d],
        stack: 'total',
        barMaxWidth: 36,
        data: valores.get(d),
        itemStyle: { color: color(d), borderColor: color('superficie'), borderWidth: 1, borderRadius: 3 },
      })),
    }),
    [anio, deportes, meses, metrica, valores],
  );

  return (
    <>
      <Leyenda deportes={deportes} />
      <Grafica etiqueta={`${METRICAS[metrica].nombre} por mes y deporte`} opcion={opcion} alto={320} />
      <TablaDatos
        titulo={`${METRICAS[metrica].nombre} por mes y deporte`}
        columnas={['Mes', ...deportes.map((d) => DEPORTES[d])]}
        filas={meses.map((m, i) => [
          nombreMes(m, true),
          ...deportes.map((d) => escribeMetrica(valores.get(d)?.[i] ?? null, metrica)),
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
          itemStyle: { borderColor: color('superficie'), borderWidth: 2, borderRadius: 4 },
        },
      ],
    }),
    [maximo, tabla],
  );
  return (
    <>
      <Grafica etiqueta="Número de actividades por día de la semana y hora de inicio" opcion={opcion} alto={250} />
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

  const opcion = useCallback(
    (color: Color) => ({
      grid: { left: 8, right: 16, top: 16, bottom: 4, containLabel: true },
      xAxis: {
        type: 'time',
        ...eje(color),
        splitLine: { show: false },
        axisLabel: { ...eje(color).axisLabel, formatter: (v: number) => MESES[new Date(v).getUTCMonth()] ?? '' },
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
          symbolSize: 8,
          itemStyle: { color: color(deporte), opacity: 0.45 },
          data: puntos.map((p) => [p.a.inicioLocal, p.v]),
        },
        {
          type: 'line',
          showSymbol: false,
          lineStyle: { width: 2.5, color: color(deporte) },
          itemStyle: { color: color(deporte) },
          data: puntos.map((p, i) => [p.a.inicioLocal, media[i]]),
        },
      ],
    }),
    [deporte, m, media, puntos],
  );

  if (puntos.length === 0) return <Vacio>{DEPORTES[deporte]} no tiene este dato en el periodo elegido.</Vacio>;
  return (
    <>
      <Grafica etiqueta={`${PROGRESO[clave]} de ${DEPORTES[deporte]} a lo largo del tiempo`} opcion={opcion} />
      <TablaDatos
        titulo={`${PROGRESO[clave]} de ${DEPORTES[deporte]}`}
        columnas={['Fecha', PROGRESO[clave], 'Media de 5']}
        filas={puntos.map((p, i) => [fechaCorta(p.a.inicioLocal), m.escribe(p.v), m.escribe(media[i] ?? p.v)])}
      />
    </>
  );
}

export default function Graficas({ actividades, filtros }: PropsVista) {
  const [metrica, setMetrica] = useState<ClaveMetrica>('horas');
  const [elegido, setElegido] = useState<ClaveDeporte>('carrera');
  const [clave, setClave] = useState<ClaveProgreso>('velocidad');
  const deportes = deportesDe(actividades);
  const deporte = deportes.includes(elegido) ? elegido : deportes[0];

  if (deporte === undefined) return <Vacio>Ninguna actividad cumple estos filtros.</Vacio>;
  return (
    <div className="rejilla">
      <div className="ancho">
        <Panel
          titulo="Evolución mensual"
          control={
            <Selector
              etiqueta="Métrica"
              valor={metrica}
              opciones={CLAVES_METRICA.map((m) => [m, METRICAS[m].nombre] as const)}
              alCambiar={setMetrica}
            />
          }
        >
          <Mensual actividades={actividades} anio={filtros.anio} metrica={metrica} />
        </Panel>
      </div>
      <Panel titulo="Reparto por deporte" nota={`Según la métrica elegida: ${METRICAS[metrica].nombre.toLowerCase()}`}>
        <Reparto actividades={actividades} metrica={metrica} />
      </Panel>
      <Panel titulo="Cuándo entrenas" nota="Por hora local de inicio">
        <Calor actividades={actividades} />
      </Panel>
      <div className="ancho">
        <Panel
          titulo="Progreso por deporte"
          nota={
            <>
              <Marca deporte={deporte} /> Cada punto es una actividad; la línea es la media de las últimas 5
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
              <Selector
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
