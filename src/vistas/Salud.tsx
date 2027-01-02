import { useCallback, useMemo, useState } from 'react';
import {
  COMPARADAS,
  comparaEntreno,
  diasSeguidos,
  media7,
  type ClaveComparada,
} from '../calculo/salud';
import type { DiaSalud } from '../datos/modelo';
import { DEPORTES, type ClaveDeporte } from '../datos/deportes';
import { deportesDe, enFechas } from '../estado/filtros';
import { con, fechaCorta, horasMinutos, MESES, num, SIN_DATOS } from '../formato';
import { aviso, eje, Grafica, TablaDatos, type Color } from '../ui/Grafica';
import { Panel, Selector, Vacio } from '../ui/Piezas';
import { Sueno } from './Sueno';
import type { PropsVista } from './tipos';

const fecha = (dia: string) => fechaCorta(Date.parse(dia));

function ejeTiempo(color: Color, largo: boolean) {
  return {
    type: 'time',
    ...eje(color),
    splitLine: { show: false },
    axisLabel: {
      ...eje(color).axisLabel,
      formatter: (v: number) => {
        const f = new Date(v);
        const mes = MESES[f.getUTCMonth()] ?? '';
        return largo ? mes : `${f.getUTCDate()} ${mes}`;
      },
    },
  };
}

interface Serie {
  nombre: string;
  color: string;
  valor: (d: DiaSalud) => number | null;
}

interface PropsDiaria {
  titulo: string;
  dias: readonly DiaSalud[];
  series: readonly Serie[];
  escribe: (v: number | null) => string;
}

/** Cada día como punto tenue y la media de 7 días como línea. */
function Diaria({ titulo, dias, series, escribe }: PropsDiaria) {
  const calculadas = useMemo(
    () =>
      series.map((s) => {
        const valores = dias.map(s.valor);
        return { ...s, valores, medias: media7(valores) };
      }),
    [dias, series],
  );
  const hay = calculadas.some((s) => s.valores.some((v) => v !== null));

  const opcion = useCallback(
    (color: Color) => ({
      grid: { left: 8, right: 16, top: 12, bottom: 4, containLabel: true },
      xAxis: ejeTiempo(color, dias.length > 60),
      yAxis: { type: 'value', scale: true, ...eje(color), axisLabel: { ...eje(color).axisLabel, formatter: (v: number) => num(v) } },
      tooltip: {
        ...aviso(color),
        trigger: 'axis',
        formatter: (puntos: { dataIndex: number }[]) => {
          const i = puntos[0]?.dataIndex ?? 0;
          return [
            fecha(dias[i]?.dia ?? ''),
            ...calculadas.flatMap((s) => {
              const prefijo = calculadas.length > 1 ? `${s.nombre}: ` : '';
              return [`${prefijo}${escribe(s.valores[i] ?? null)}`, `Media de 7 días: ${escribe(s.medias[i] ?? null)}`];
            }),
          ].join('\n');
        },
      },
      series: calculadas.flatMap((s) => [
        {
          type: 'scatter',
          symbolSize: 5,
          itemStyle: { color: color(s.color), opacity: 0.35 },
          data: dias.map((d, i) => [Date.parse(d.dia), s.valores[i]]),
        },
        {
          type: 'line',
          showSymbol: false,
          connectNulls: false,
          smooth: 0.3,
          smoothMonotone: 'x',
          lineStyle: { width: 3.5, cap: 'round', color: color(s.color) },
          itemStyle: { color: color(s.color) },
          data: dias.map((d, i) => [Date.parse(d.dia), s.medias[i]]),
        },
      ]),
    }),
    [calculadas, dias, escribe],
  );

  if (!hay) return <Vacio>Sin datos en el periodo elegido.</Vacio>;
  return (
    <>
      {series.length > 1 && (
        <ul className="leyenda">
          {series.map((s) => (
            <li key={s.nombre}>
              <span className="marca" style={{ background: `var(--${s.color})` }} aria-hidden="true" />
              {s.nombre}
            </li>
          ))}
        </ul>
      )}
      <Grafica etiqueta={`${titulo}: valor diario y media de 7 días`} opcion={opcion} alto={230} />
      <TablaDatos
        titulo={titulo}
        columnas={['Día', ...series.flatMap((s) => [s.nombre, `${s.nombre}, media de 7 días`])]}
        filas={dias.map((d, i) => [
          fecha(d.dia),
          ...calculadas.flatMap((s) => [escribe(s.valores[i] ?? null), escribe(s.medias[i] ?? null)]),
        ])}
      />
    </>
  );
}

const ESCRIBE: Record<ClaveComparada, (v: number | null) => string> = {
  pasos: (v) => num(v),
  pulsoReposo: (v) => con(v, 'ppm', 1),
  estres: (v) => num(v, 1),
  bateria: (v) => num(v, 1),
  dormido: horasMinutos,
  puntuacion: (v) => num(v, 1),
  hrv: (v) => con(v, 'ms', 1),
};

function diferencia(clave: ClaveComparada, conEntreno: number | null, sinEntreno: number | null): string {
  if (conEntreno === null || sinEntreno === null) return SIN_DATOS;
  const d = conEntreno - sinEntreno;
  return `${d < 0 ? '−' : '+'}${ESCRIBE[clave](Math.abs(d))}`;
}

const SERIES = {
  pulso: [{ nombre: 'Pulso en reposo', color: 'dato', valor: (d) => d.pulsoReposo }],
  hrv: [{ nombre: 'HRV', color: 'dato', valor: (d) => d.hrv }],
  estres: [{ nombre: 'Estrés', color: 'dato', valor: (d) => d.estres }],
  pasos: [{ nombre: 'Pasos', color: 'dato', valor: (d) => d.pasos }],
  bateria: [
    { nombre: 'Máxima del día', color: 'dato', valor: (d) => d.bateriaMaxima },
    { nombre: 'Mínima del día', color: 'fase-despierto', valor: (d) => d.bateriaMinima },
  ],
} as const satisfies Record<string, readonly Serie[]>;

const enPpm = (v: number | null) => con(v, 'ppm');
const enMs = (v: number | null) => con(v, 'ms');
const entero = (v: number | null) => num(v);

export default function Salud({ datos, actividades, filtros }: PropsVista) {
  const dias = useMemo(() => diasSeguidos(datos.dias.filter((d) => enFechas(d.dia, filtros))), [datos, filtros]);
  const [entreno, setEntreno] = useState<ClaveDeporte | 'todos'>('todos');
  const deportes = useMemo(() => deportesDe(actividades), [actividades]);
  const elegido = entreno !== 'todos' && deportes.includes(entreno) ? entreno : 'todos';
  const comparacion = useMemo(
    () => comparaEntreno(dias, datos.dias, elegido === 'todos' ? actividades : actividades.filter((a) => a.deporte === elegido), datos.actividades),
    [actividades, datos, dias, elegido],
  );
  if (dias.length === 0) return <Vacio>No hay datos de salud en el periodo elegido.</Vacio>;

  return (
    <div className="rejilla">
      <div className="ancho">
        <Sueno dias={dias} actividades={datos.actividades} />
      </div>
      <Panel titulo="Pulso en reposo" nota="Puntos: cada día. Línea: media de 7 días">
        <Diaria titulo="Pulso en reposo" dias={dias} series={SERIES.pulso} escribe={enPpm} />
      </Panel>
      <Panel titulo="HRV nocturna" nota="Puntos: cada noche. Línea: media de 7 días">
        <Diaria titulo="HRV nocturna" dias={dias} series={SERIES.hrv} escribe={enMs} />
      </Panel>
      <Panel titulo="Estrés medio" nota="De 0 a 100">
        <Diaria titulo="Estrés medio" dias={dias} series={SERIES.estres} escribe={entero} />
      </Panel>
      <Panel titulo="Body Battery" nota="De 0 a 100">
        <Diaria titulo="Body Battery" dias={dias} series={SERIES.bateria} escribe={entero} />
      </Panel>
      <div className="ancho">
        <Panel titulo="Pasos">
          <Diaria titulo="Pasos" dias={dias} series={SERIES.pasos} escribe={entero} />
        </Panel>
      </div>
      <div className="ancho">
        <Panel
          titulo="Días con y sin entreno"
          nota="Son medias de tus datos: muestran si algo coincide, no que una cosa cause la otra. El sueño y la HRV son los de la noche siguiente."
          control={
            deportes.length > 1 && (
              <Selector
                etiqueta="Entreno"
                valor={elegido}
                opciones={[['todos', 'Cualquiera'], ...deportes.map((d) => [d, DEPORTES[d]] as const)]}
                alCambiar={setEntreno}
              />
            )
          }
        >
          <div className="desplazable" tabIndex={0} role="region" aria-label="Días con y sin entreno">
            <table>
              <thead>
                <tr>
                  {['Medida', 'Con entreno', 'Sin entreno', 'Diferencia', 'Días comparados'].map((t) => (
                    <th key={t} scope="col">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparacion.map(({ clave, con: c, sin: s }) => (
                  <tr key={clave}>
                    <th scope="row">{COMPARADAS[clave].nombre}</th>
                    <td>{ESCRIBE[clave](c.media)}</td>
                    <td>{ESCRIBE[clave](s.media)}</td>
                    <td>{diferencia(clave, c.media, s.media)}</td>
                    <td>
                      {num(c.dias)} y {num(s.dias)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}
