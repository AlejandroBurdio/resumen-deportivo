import type { EChartsType } from 'echarts/core';
import { useCallback, useMemo, useState } from 'react';
import { agrupaSueno, eligeNoches, mediaSueno, NOCHES, type Agrupacion, type ClaveNoches, type GrupoSueno } from '../calculo/salud';
import { limitesMes } from '../calculo/resumen';
import { sumaDias } from '../datos/fechas';
import type { Actividad, DiaSalud } from '../datos/modelo';
import { cambiaFiltros } from '../estado/ruta';
import { con, diaMes, horaCorta, horasMinutos, MESES, NOMBRES_MES, num, SIN_DATOS } from '../formato';
import { aviso, eje, Grafica, TablaDatos, type Color } from '../ui/Grafica';
import { Panel, Segmentos, Selector, Vacio } from '../ui/Piezas';

const FASES = [
  ['profundo', 'Profundo', 'fase-profundo'],
  ['ligero', 'Ligero', 'fase-ligero'],
  ['rem', 'REM', 'fase-rem'],
  ['despierto', 'Despierto', 'fase-despierto'],
] as const;
type Fase = (typeof FASES)[number][0];

const hora = (minutos: number | null) => (minutos === null ? SIN_DATOS : horaCorta(Math.round(minutos) * 60_000));
const enHoras = (v: number) => `${num(v)} h`;
/** El eje del horario cuenta desde las 12 de la mañana de la víspera, para no cortar la noche. */
const MEDIODIA = 720;

interface Medida {
  nombre: string;
  valor: (g: GrupoSueno) => number | null;
  escribe: (g: GrupoSueno) => string;
  eje: (v: number) => string;
}
const una = (nombre: string, campo: 'puntuacion' | 'despertares' | 'estres' | 'respiracion', decimales: number): Medida => ({
  nombre,
  valor: (g) => g[campo],
  escribe: (g) => num(g[campo], decimales),
  eje: (v) => num(v),
});
const MEDIDAS = {
  fases: { nombre: 'Fases', valor: (g) => g.dormido, escribe: (g) => horasMinutos(g.dormido), eje: enHoras },
  horario: {
    nombre: 'Horario',
    valor: (g) => g.acostado,
    escribe: (g) => `${hora(g.acostado)} a ${hora(g.levantado)}`,
    eje: (v) => hora(v - MEDIODIA),
  },
  dormido: { nombre: 'Horas dormidas', valor: (g) => (g.dormido === null ? null : g.dormido / 3600), escribe: (g) => horasMinutos(g.dormido), eje: enHoras },
  puntuacion: una('Puntuación', 'puntuacion', 0),
  despertares: una('Despertares', 'despertares', 1),
  estres: una('Estrés al dormir', 'estres', 0),
  respiracion: una('Respiraciones por minuto', 'respiracion', 1),
} satisfies Record<string, Medida>;
type ClaveMedida = keyof typeof MEDIDAS;

const AGRUPACIONES = [['noche', 'Noches'], ['semana', 'Semanas'], ['mes', 'Meses']] as const;
/** Más noches que estas no se distinguen: se abre por semanas, y por noches sale la barra para acotar. */
const MAXIMO_NOCHES = 62;

function titulo({ dia }: GrupoSueno, por: Agrupacion): string {
  if (por === 'mes') return `${NOMBRES_MES[Number(dia.slice(5, 7)) - 1] ?? ''} de ${dia.slice(0, 4)}`;
  return por === 'semana' ? `Semana del ${diaMes(dia)}` : `Noche del ${diaMes(sumaDias(dia, -1))} al ${diaMes(dia)}`;
}

/** El sueño de un periodo: se elige qué ver, qué noches y cómo juntarlas, y cada barra se puede tocar. */
export function Sueno({ dias, actividades }: { dias: readonly DiaSalud[]; actividades: readonly Actividad[] }) {
  const [medida, setMedida] = useState<ClaveMedida>('fases');
  const [cuales, setCuales] = useState<ClaveNoches>('todas');
  // Lo elegido vale para este periodo: al entrar en un mes se ven sus noches.
  const periodo = `${dias[0]?.dia ?? ''} ${dias.length}`;
  const [agrupada, setAgrupada] = useState<{ periodo: string; por: Agrupacion } | null>(null);
  const por = agrupada?.periodo === periodo ? agrupada.por : dias.length > MAXIMO_NOCHES ? 'semana' : 'noche';
  const [ocultas, setOcultas] = useState<readonly Fase[]>([]);
  const [elegida, setElegida] = useState<string | null>(null);
  const [tramo, setTramo] = useState<readonly [number, number] | null>(null);

  const noches = useMemo(() => eligeNoches(dias, cuales, actividades), [actividades, cuales, dias]);
  const grupos = useMemo(() => agrupaSueno(noches, por), [noches, por]);
  const acotable = grupos.length > MAXIMO_NOCHES;
  const [desde, hasta] = acotable && tramo ? tramo : [0, grupos.length - 1];
  const resumen = useMemo(() => {
    const [primero, siguiente] = [grupos[desde]?.dia ?? '', grupos[hasta + 1]?.dia];
    return mediaSueno(primero, noches.filter(({ dia }) => dia >= primero && (siguiente === undefined || dia < siguiente)));
  }, [desde, grupos, hasta, noches]);
  const indice = grupos.findIndex((g) => g.dia === elegida);
  const actual = grupos[indice];

  const opcion = useCallback(
    (color: Color) => {
      const punto = (i: number, value: number | null, extra: object = {}) => ({ value, itemStyle: { opacity: indice === -1 || indice === i ? 1 : 0.35, ...extra } });
      const barra = { type: 'bar', stack: 'noche', barCategoryGap: grupos.length > 120 ? '10%' : '25%', barMaxWidth: 56 };
      const horario = grupos.map((g) => (g.acostado === null || g.levantado === null ? null : ([g.acostado + MEDIODIA, g.levantado - g.acostado] as const)));
      const inicios = horario.flatMap((h) => (h ? [h[0]] : []));
      const finales = horario.flatMap((h) => (h ? [h[0] + h[1]] : []));
      const m = MEDIDAS[medida];
      return {
        grid: { left: 8, right: 8, top: 12, bottom: acotable ? 52 : 4, containLabel: true },
        xAxis: {
          type: 'category',
          data: grupos.map((g) => g.dia),
          ...eje(color),
          splitLine: { show: false },
          axisLabel: {
            ...eje(color).axisLabel,
            formatter: (d: string) => `${por === 'mes' ? '' : `${Number(d.slice(8))} `}${MESES[Number(d.slice(5, 7)) - 1] ?? ''}`,
          },
        },
        yAxis: {
          type: 'value',
          ...eje(color),
          axisLabel: { ...eje(color).axisLabel, formatter: m.eje },
          ...(medida === 'horario' && inicios.length > 0
            ? { inverse: true, interval: 120, min: Math.floor(Math.min(...inicios) / 120) * 120, max: Math.ceil(Math.max(...finales) / 120) * 120 }
            : { inverse: false, interval: null, min: null, max: null }),
        },
        dataZoom: [
          {
            type: 'slider',
            show: acotable,
            left: 12,
            right: 12,
            bottom: 4,
            height: 32,
            brushSelect: false,
            showDetail: false,
            minValueSpan: 6,
            borderColor: 'transparent',
            backgroundColor: color('fondo'),
            fillerColor: color('dato-suave'),
            handleSize: '100%',
            handleStyle: { color: color('superficie'), borderColor: color('dato'), borderWidth: 2 },
            moveHandleSize: 0,
            dataBackground: { lineStyle: { opacity: 0 }, areaStyle: { color: color('borde'), opacity: 1 } },
            selectedDataBackground: { lineStyle: { opacity: 0 }, areaStyle: { color: color('dato'), opacity: 0.6 } },
          },
        ],
        tooltip: {
          ...aviso(color),
          trigger: 'axis',
          axisPointer: { type: 'shadow', shadowStyle: { color: color('linea'), opacity: 0.5 } },
          formatter: (puntos: { dataIndex: number }[]) => {
            const g = grupos[puntos[0]?.dataIndex ?? 0];
            if (!g) return '';
            const lineas = medida === 'fases' ? FASES.map(([f, nombre]) => `${nombre}: ${horasMinutos(g[f])}`) : [`${m.nombre}: ${m.escribe(g)}`];
            return [titulo(g, por), ...lineas].join('\n');
          },
        },
        series:
          medida === 'fases'
            ? FASES.filter(([f]) => !ocultas.includes(f)).map(([f, nombre, tono]) => ({
                ...barra,
                id: f,
                name: nombre,
                itemStyle: { color: color(tono), borderColor: color('superficie'), borderWidth: grupos.length > 120 ? 0 : 0.5 },
                data: grupos.map((g, i) => punto(i, g[f] === null ? null : g[f] / 3600)),
              }))
            : medida === 'horario'
              ? [
                  { ...barra, id: 'base', silent: true, itemStyle: { color: 'transparent' }, data: horario.map((h) => h?.[0] ?? null) },
                  { ...barra, id: 'horario', itemStyle: { color: color('dato'), borderRadius: 4 }, data: horario.map((h, i) => punto(i, h?.[1] ?? null)) },
                ]
              : [{ ...barra, id: 'medida', itemStyle: { color: color('dato'), borderRadius: [4, 4, 0, 0] }, data: grupos.map((g, i) => punto(i, m.valor(g))) }],
      };
    },
    [acotable, grupos, indice, medida, ocultas, por],
  );

  const alCrear = useCallback(
    (g: EChartsType) => {
      const lienzo = g.getZr();
      const alPulsar = (e: { offsetX: number; offsetY: number }) => {
        if (!g.containPixel('grid', [e.offsetX, e.offsetY])) return;
        const dia = grupos[g.convertFromPixel({ xAxisIndex: 0 }, e.offsetX)]?.dia ?? null;
        setElegida((previa) => (previa === dia ? null : dia));
      };
      const alAcotar = () => {
        const [z] = (g.getOption() as { dataZoom?: { startValue: number; endValue: number }[] }).dataZoom ?? [];
        if (z) setTramo([z.startValue, z.endValue]);
      };
      g.on('datazoom', alAcotar);
      lienzo.on('click', alPulsar);
      // Si hay muchas, se empieza por las últimas.
      g.dispatchAction({ type: 'dataZoom', startValue: acotable ? grupos.length - MAXIMO_NOCHES : 0, endValue: grupos.length - 1 });
      return () => {
        if (g.isDisposed()) return;
        g.off('datazoom', alAcotar);
        lienzo.off('click', alPulsar);
      };
    },
    [acotable, grupos],
  );

  // Las noches sin reloj se saltan.
  const anterior = grupos.findLast((x, i) => i < indice && x.noches > 0);
  const siguiente = grupos.find((x, i) => i > indice && x.noches > 0);
  const g = actual ?? resumen;
  const parte = (fase: 'profundo' | 'rem') => (g[fase] === null || !g.dormido ? SIN_DATOS : `${num((g[fase] / g.dormido) * 100)} %`);
  const lecturas: [string, string][] = [
    ['Dormido', horasMinutos(g.dormido)],
    ['Puntuación', num(g.puntuacion)],
    ['Te acuestas', hora(g.acostado)],
    ['Te levantas', hora(g.levantado)],
    ['Profundo', parte('profundo')],
    ['REM', parte('rem')],
    ['Despertares', num(g.despertares, actual && por === 'noche' ? 0 : 1)],
    ['Estrés al dormir', num(g.estres)],
  ];

  return (
    <Panel titulo="Sueño" nota={por === 'noche' ? 'Cada barra es una noche. Tócala para verla por dentro.' : `Cada barra es la media por noche de ${por === 'mes' ? 'un mes' : 'una semana'}. Tócala para verla por dentro.`}>
      <div className="sueno-mandos">
        <Selector etiqueta="Qué ver" valor={medida} opciones={(Object.keys(MEDIDAS) as ClaveMedida[]).map((k) => [k, MEDIDAS[k].nombre] as const)} alCambiar={setMedida} />
        <Selector etiqueta="Qué noches" valor={cuales} opciones={Object.entries(NOCHES) as [ClaveNoches, string][]} alCambiar={setCuales} />
        <Segmentos etiqueta="Agrupar por" valor={por} opciones={AGRUPACIONES} alCambiar={(v) => { setAgrupada({ periodo, por: v }); setElegida(null); }} />
      </div>
      {resumen.noches === 0 && grupos.every((x) => x.noches === 0) ? (
        <Vacio>Sin datos de sueño en el periodo elegido.</Vacio>
      ) : (
        <>
          {medida === 'fases' && (
            <div className="sueno-fases" role="group" aria-label="Fases que se ven">
              {FASES.map(([f, nombre, tono]) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={!ocultas.includes(f)}
                  onClick={() => {
                    const nuevas = ocultas.includes(f) ? ocultas.filter((x) => x !== f) : [...ocultas, f];
                    // Sin ninguna no habría gráfica: vuelven todas.
                    setOcultas(nuevas.length === FASES.length ? [] : nuevas);
                  }}
                >
                  <span className="marca" style={{ background: `var(--${tono})` }} aria-hidden="true" />
                  {nombre}
                </button>
              ))}
            </div>
          )}
          <Grafica etiqueta={`${MEDIDAS[medida].nombre} del sueño por ${por === 'noche' ? 'noches' : por === 'semana' ? 'semanas' : 'meses'}`} opcion={opcion} alto={acotable ? 340 : 300} alCrear={alCrear} />
          {acotable && <p className="nota">Arrastra los extremos de la barra de abajo para ver más o menos noches.</p>}
          <div className="sueno-detalle">
            <p aria-live="polite">
              <strong>{actual ? titulo(actual, por) : `Media de ${con(resumen.noches, resumen.noches === 1 ? 'noche' : 'noches')}`}</strong>
              {actual && por !== 'noche' && <span className="nota"> {con(actual.noches, actual.noches === 1 ? 'noche' : 'noches')} con datos</span>}
            </p>
            {g.noches === 0 ? (
              <p className="nota">Sin datos de sueño: puede que no llevaras el reloj.</p>
            ) : (
              <dl className="lecturas">
                {lecturas.map(([nombre, valor]) => (
                  <div key={nombre}>
                    <dt>{nombre}</dt>
                    <dd>{valor}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="controles">
              {actual ? (
                <>
                  <button type="button" className="boton suave" disabled={!anterior} onClick={() => { setElegida(anterior?.dia ?? null); }}>Anterior</button>
                  <button type="button" className="boton suave" disabled={!siguiente} onClick={() => { setElegida(siguiente?.dia ?? null); }}>Siguiente</button>
                  {por !== 'noche' && (
                    <button
                      type="button"
                      className="boton suave"
                      onClick={() => {
                        setElegida(null);
                        cambiaFiltros(por === 'mes' ? limitesMes(actual.dia.slice(0, 7)) : { desde: actual.dia, hasta: sumaDias(actual.dia, 6) }, true);
                      }}
                    >
                      Ver sus noches
                    </button>
                  )}
                  <button type="button" className="boton suave" onClick={() => { setElegida(null); }}>Ver la media</button>
                </>
              ) : (
                <button type="button" className="boton suave" onClick={() => { setElegida(grupos.findLast((x, i) => i <= hasta && x.noches > 0)?.dia ?? null); }}>
                  {por === 'noche' ? 'Ver noche a noche' : por === 'semana' ? 'Ver semana a semana' : 'Ver mes a mes'}
                </button>
              )}
            </div>
          </div>
          <TablaDatos
            titulo="Sueño"
            columnas={[por === 'noche' ? 'Noche' : 'Periodo', 'Noches con datos', 'Dormido', ...FASES.map(([, nombre]) => nombre), 'Puntuación', 'Te acuestas', 'Te levantas']}
            filas={grupos.map((x) => [titulo(x, por), num(x.noches), horasMinutos(x.dormido), ...FASES.map(([f]) => horasMinutos(x[f])), num(x.puntuacion), hora(x.acostado), hora(x.levantado)])}
          />
        </>
      )}
    </Panel>
  );
}
