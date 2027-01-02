import { BarChart, HeatmapChart, LineChart, ScatterChart } from 'echarts/charts';
import { AxisPointerComponent, DataZoomSliderComponent, GridComponent, TooltipComponent, VisualMapComponent } from 'echarts/components';
import { init, use as registra, type EChartsCoreOption, type EChartsType } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef, type ReactNode } from 'react';
import { resuelveColor } from './colores';
import { useTema } from './tema';

registra([
  BarChart,
  HeatmapChart,
  LineChart,
  ScatterChart,
  AxisPointerComponent,
  DataZoomSliderComponent,
  GridComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

export type Color = (variable: string) => string;

interface Props {
  /** Descripción para lectores de pantalla. */
  etiqueta: string;
  /** Debe estar memorizada: la gráfica se repinta cuando cambia. */
  opcion: (color: Color) => EChartsCoreOption;
  alto?: number;
  alCrear?: (grafica: EChartsType) => (() => void) | undefined;
}

const FUENTE = "'Archivo Variable', system-ui, sans-serif";

/** Opciones comunes de los ejes: rejilla discreta y texto legible. */
export function eje(color: Color) {
  return {
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: color('texto-suave'), fontFamily: FUENTE, fontSize: 12, hideOverlap: true },
    splitLine: { lineStyle: { color: color('linea') } },
    nameTextStyle: { color: color('texto-suave'), fontFamily: FUENTE, fontSize: 12 },
  };
}

/**
 * El aviso emergente se dibuja en el canvas (`richText`), no como HTML: los
 * nombres que vienen del ZIP no pueden inyectar nada y la CSP sigue estricta.
 */
export function aviso(color: Color) {
  return {
    renderMode: 'richText' as const,
    confine: true,
    backgroundColor: color('superficie'),
    borderColor: color('linea'),
    borderWidth: 1,
    borderRadius: 12,
    padding: [12, 14],
    shadowBlur: 18,
    shadowColor: 'rgba(0, 0, 0, 0.18)',
    textStyle: { color: color('texto'), fontFamily: FUENTE, fontSize: 13, lineHeight: 19 },
  };
}

export function Grafica({ etiqueta, opcion, alto = 300, alCrear }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const grafica = useRef<EChartsType | null>(null);
  const tema = useTema();

  useEffect(() => {
    if (!caja.current) return;
    const g = init(caja.current);
    grafica.current = g;
    const observador = new ResizeObserver(() => {
      g.resize();
    });
    observador.observe(caja.current);
    return () => {
      observador.disconnect();
      g.dispose();
      grafica.current = null;
    };
  }, []);

  useEffect(() => {
    const pinta = () => {
      // Un aviso abierto apunta a series que pueden dejar de existir.
      grafica.current?.dispatchAction({ type: 'hideTip' });
      grafica.current?.setOption(
        {
          animation: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          animationDuration: 700,
          animationEasing: 'cubicOut',
          animationDurationUpdate: 450,
          // Las horas locales se guardan como si fueran UTC.
          useUTC: true,
          ...opcion(resuelveColor),
        },
        // Conserva las series con el mismo id: al filtrar, las barras se transforman en vez de reaparecer.
        { replaceMerge: ['series', 'xAxis', 'yAxis', 'grid'] },
      );
    };
    pinta();
    // El canvas no se repinta solo cuando termina de cargar la fuente.
    let vigente = true;
    if (document.fonts.status !== 'loaded') {
      void document.fonts.ready.then(() => {
        if (vigente) pinta();
      });
    }
    return () => {
      vigente = false;
    };
  }, [opcion, tema]);

  useEffect(() => (grafica.current ? alCrear?.(grafica.current) : undefined), [alCrear]);

  return <div ref={caja} role="img" aria-label={etiqueta} className="grafica" style={{ height: alto }} />;
}

interface PropsTabla {
  titulo: string;
  columnas: readonly string[];
  filas: readonly (readonly ReactNode[])[];
}

/** Los mismos datos de una gráfica, en texto. */
export function TablaDatos({ titulo, columnas, filas }: PropsTabla) {
  return (
    <details className="tabla-datos">
      <summary>Ver como tabla</summary>
      <div className="desplazable" tabIndex={0} role="region" aria-label={titulo}>
        <table>
          <caption className="oculto">{titulo}</caption>
          <thead>
            <tr>
              {columnas.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila, i) => (
              <tr key={i}>
                {fila.map((celda, j) => (j === 0 ? <th key={j} scope="row">{celda}</th> : <td key={j}>{celda}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
