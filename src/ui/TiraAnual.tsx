import { useMemo, type KeyboardEvent, type PointerEvent } from 'react';
import { suaviza } from '../figuras/suaviza';

interface Props {
  etiqueta: string;
  /** Un valor por día, desde el 1 de enero. */
  valores: readonly number[];
  dia: number;
  /** Lo que se lee del día elegido. */
  texto: string;
  /** true: se recorren todos los días, no solo los que tienen algo. */
  continua?: boolean;
  alCambiar: (dia: number) => void;
}

const ALTO = 40;

/** El año en una tira: se arrastra o se recorre con las flechas. */
export function TiraAnual({ etiqueta, valores, dia, texto, continua = false, alCambiar }: Props) {
  const total = valores.length;
  const activos = useMemo(() => valores.flatMap((v, i) => (v > 0 || continua ? [i] : [])), [valores, continua]);
  const trazo = useMemo(() => {
    const serie = continua ? suaviza(valores) : valores;
    const maximo = Math.max(1e-6, ...serie);
    const alto = (v: number) => (v <= 0 ? 0 : 2 + (ALTO - 3) * Math.sqrt(v / maximo));
    if (continua) return `M0 ${ALTO}${serie.map((v, i) => `L${i} ${(ALTO - alto(v)).toFixed(1)}`).join('')}V${ALTO}Z`;
    return serie.flatMap((v, i) => (v > 0 ? [`M${i} ${ALTO}v${(-alto(v)).toFixed(1)}h.85V${ALTO}z`] : [])).join('');
  }, [valores, continua]);

  const cercano = (d: number) => activos.reduce((m, x) => (Math.abs(x - d) < Math.abs(m - d) ? x : m), activos[0] ?? 0);
  const senala = (e: PointerEvent<HTMLDivElement>) => {
    const caja = e.currentTarget.getBoundingClientRect();
    alCambiar(cercano(((e.clientX - caja.left) / caja.width) * total));
  };
  const teclea = (e: KeyboardEvent) => {
    const i = activos.indexOf(cercano(dia));
    const salto: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: continua ? 30 : 5, PageDown: continua ? -30 : -5, Home: -total, End: total };
    const paso = salto[e.key];
    if (paso === undefined) return;
    e.preventDefault();
    alCambiar(activos[Math.min(activos.length - 1, Math.max(0, i + paso))] ?? 0);
  };

  return (
    <div
      className="tira"
      role="slider"
      tabIndex={0}
      aria-label={etiqueta}
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={Math.round(dia) + 1}
      aria-valuetext={texto}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        senala(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) senala(e);
      }}
      onKeyDown={teclea}
    >
      <svg viewBox={`0 0 ${total} ${ALTO}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={trazo} />
      </svg>
      <span className="tira-cursor" style={{ left: `${((dia + 0.5) / total) * 100}%` }} />
    </div>
  );
}
