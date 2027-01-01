import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { METRICAS, porDia, suma, type ClaveMetrica } from '../calculo/resumen';
import { DEPORTES } from '../datos/deportes';
import { DIA_MS, diaDe } from '../datos/fechas';
import type { Actividad } from '../datos/modelo';
import { diaMes, horasMinutos, MESES, num } from '../formato';
import { colorDeporte } from './colores';

const CENTRO = 200;
const INTERIOR = 124;
const LARGO = 58;

function punto(fraccion: number, radio: number): [number, number] {
  const a = fraccion * 2 * Math.PI - Math.PI / 2;
  return [CENTRO + radio * Math.cos(a), CENTRO + radio * Math.sin(a)];
}

function trazo(fraccion: number, desde: number, hasta: number): string {
  const [x1, y1] = punto(fraccion, desde);
  const [x2, y2] = punto(fraccion, hasta);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}L${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function resumenDia(actividades: readonly Actividad[]): string {
  if (actividades.length === 0) return 'sin actividades';
  return actividades.map((a) => `${DEPORTES[a.deporte]}, ${horasMinutos(a.duracion)}`).join('; ');
}

interface Props {
  anio: number;
  /** Lo que mide el largo de cada marca y la cifra central. */
  metrica: ClaveMetrica;
  /** Durante la reproducción, número de días ya contados. */
  hasta: number | null;
  alElegirMes: (mes: number) => void;
  actividades: readonly Actividad[];
  elegido: string | null;
  alElegir: (dia: string) => void;
}

/** Los días del año en un anillo. Cada marca crece con la métrica elegida y lleva el color de su deporte. */
export function Esfera({ anio, metrica, hasta, actividades, elegido, alElegir, alElegirMes }: Props) {
  const [senalado, setSenalado] = useState<string | null>(null);
  const [mesSenalado, setMesSenalado] = useState<number | null>(null);
  const inicio = Date.UTC(anio, 0, 1);
  const total = (Date.UTC(anio + 1, 0, 1) - inicio) / DIA_MS;
  const dias = useMemo(() => porDia(actividades), [actividades]);
  const indice = (dia: string) => Math.round((Date.parse(dia) - inicio) / DIA_MS);
  const diaEn = (i: number) => diaDe(inicio + (((i % total) + total) % total) * DIA_MS);

  const marcas = useMemo(() => {
    const mide = (a: Actividad) => METRICAS[metrica].valor(a) ?? 0;
    const delDia = (lista: readonly Actividad[]) => lista.reduce((s, a) => s + mide(a), 0);
    const maximo = Math.max(1e-9, ...[...dias.values()].map(delDia));
    return Array.from({ length: total }, (_, i) => {
      const dia = diaDe(inicio + i * DIA_MS);
      const lista = dias.get(dia) ?? [];
      const fraccion = (i + 0.5) / total;
      if (lista.length === 0) {
        return <path key={dia} d={trazo(fraccion, INTERIOR, INTERIOR + 4)} className="esfera-descanso" />;
      }
      const suya = delDia(lista);
      const largo = 10 + (LARGO - 10) * Math.sqrt(suya / maximo);
      let desde = INTERIOR;
      return lista.map((a) => {
        const hasta = desde + largo * (suya > 0 ? mide(a) / suya : 1 / lista.length);
        const d = trazo(fraccion, desde, hasta);
        desde = hasta;
        return <path key={a.id} d={d} className="esfera-dia" style={{ stroke: colorDeporte(a.deporte) }} />;
      });
    });
  }, [dias, inicio, metrica, total]);

  /** Mes cuyo nombre está bajo el puntero. */
  const mesEn = (e: PointerEvent<SVGSVGElement>): number | null => {
    const caja = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - caja.left) / caja.width) * 400 - CENTRO;
    const y = ((e.clientY - caja.top) / caja.height) * 400 - CENTRO;
    const radio = Math.hypot(x, y);
    if (radio < 90 || radio >= INTERIOR - 8) return null;
    const fraccion = (Math.atan2(y, x) / (2 * Math.PI) + 1.25) % 1;
    return new Date(inicio + fraccion * total * DIA_MS).getUTCMonth();
  };

  const desdePuntero = (e: PointerEvent<SVGSVGElement>): string | null => {
    const caja = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - caja.left) / caja.width) * 400 - CENTRO;
    const y = ((e.clientY - caja.top) / caja.height) * 400 - CENTRO;
    const radio = Math.hypot(x, y);
    if (radio < INTERIOR - 8 || radio > INTERIOR + LARGO + 16) return null;
    const fraccion = (Math.atan2(y, x) / (2 * Math.PI) + 1.25) % 1;
    const i = Math.min(total - 1, Math.floor(fraccion * total));
    // Las marcas son muy finas: se acepta la del día contiguo si el señalado está vacío.
    const cercano = [i, i - 1, i + 1].map(diaEn).find((d) => dias.has(d));
    return cercano ?? diaEn(i);
  };

  const alPulsarTecla = (e: KeyboardEvent) => {
    const i = elegido === null ? -1 : indice(elegido);
    const destino = {
      ArrowRight: i + 1,
      ArrowUp: i + 1,
      ArrowLeft: i - 1,
      ArrowDown: i - 1,
      PageUp: i + 7,
      PageDown: i - 7,
      Home: 0,
      End: total - 1,
    }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    alElegir(diaEn(destino));
  };

  const activo = hasta === null ? (senalado ?? elegido) : null;
  const suyas = activo === null ? null : (dias.get(activo) ?? []);
  const limite = hasta === null ? null : diaDe(inicio + Math.max(0, hasta - 1) * DIA_MS);
  const cuenta = suma(limite === null ? actividades : actividades.filter((a) => a.dia <= limite), metrica);
  const valor = cuenta === null ? (limite === null ? '–' : '0') : num(cuenta);
  const { nombre, unidad } = METRICAS[metrica];

  return (
    <svg
      viewBox="0 0 400 400"
      className="esfera"
      role="slider"
      tabIndex={0}
      aria-label={`Días de ${anio}`}
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={elegido === null ? 1 : indice(elegido) + 1}
      aria-valuetext={
        elegido === null ? 'Ningún día elegido' : `${diaMes(elegido)}: ${resumenDia(dias.get(elegido) ?? [])}`
      }
      onKeyDown={alPulsarTecla}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        setSenalado(desdePuntero(e));
        setMesSenalado(mesEn(e));
      }}
      onPointerLeave={() => {
        setSenalado(null);
        setMesSenalado(null);
      }}
      onPointerUp={(e) => {
        const dia = desdePuntero(e);
        const mes = mesEn(e);
        if (dia !== null) alElegir(dia);
        else if (mes !== null) alElegirMes(mes);
      }}
    >
      <circle cx={CENTRO} cy={CENTRO} r={198} className="esfera-fondo" />
      {MESES.map((mes, m) => {
        const desde = (Date.UTC(anio, m, 1) - inicio) / DIA_MS;
        const hasta = (Date.UTC(anio, m + 1, 1) - inicio) / DIA_MS;
        const [x, y] = punto((desde + hasta) / 2 / total, 106);
        return (
          <g key={mes}>
            <path d={trazo(desde / total, INTERIOR - 10, INTERIOR - 3)} className="esfera-mes" />
            <text x={x} y={y} className="esfera-etiqueta" data-senalado={m === mesSenalado}>
              {mes}
            </text>
          </g>
        );
      })}
      {hasta === null ? marcas : marcas.slice(0, hasta)}
      {limite !== null && hasta !== null && (
        <path d={trazo(hasta / total, INTERIOR - 8, INTERIOR + LARGO + 9)} className="esfera-aguja" />
      )}
      {activo !== null && (
        <path d={trazo((indice(activo) + 0.5) / total, INTERIOR - 8, INTERIOR + LARGO + 9)} className="esfera-aguja" />
      )}
      {activo === null || suyas === null ? (
        <>
          <text x={CENTRO} y={196} className="esfera-cifra" style={{ fontSize: valor.length > 6 ? 36 : valor.length > 4 ? 44 : 62 }}>
            {valor}
          </text>
          <text x={CENTRO} y={224} className="esfera-pie">
            {limite !== null
              ? `${nombre.toLowerCase()}, ${diaMes(limite)}`
              : cuenta === null
                ? 'sin datos'
                : `${unidad && unidad !== 'h' && unidad !== 'km' ? `${unidad} de ` : ''}${nombre.toLowerCase()} en ${anio}`}
          </text>
        </>
      ) : (
        <>
          <text x={CENTRO} y={176} className="esfera-pie">
            {diaMes(activo)}
          </text>
          <text x={CENTRO} y={208} className="esfera-cifra menor">
            {suyas.length === 0 ? 'Descanso' : horasMinutos(suyas.some((a) => a.duracion !== null) ? suyas.reduce((s, a) => s + (a.duracion ?? 0), 0) : null)}
          </text>
          <text x={CENTRO} y={232} className="esfera-pie">
            {[...new Set(suyas.map((a) => DEPORTES[a.deporte]))].join(' + ')}
          </text>
        </>
      )}
    </svg>
  );
}
