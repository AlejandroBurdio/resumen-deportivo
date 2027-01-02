import { useMemo, useRef, useState } from 'react';
import { masAlto } from '../../calculo/curiosidades';
import { horasPorDia, titular, type Papel } from '../../calculo/escenas';
import { porDia } from '../../calculo/resumen';
import { DIA_MS, diaDe } from '../../datos/fechas';
import type { Actividad } from '../../datos/modelo';
import type { Sierra } from '../../figuras/sierra';
import { suaviza } from '../../figuras/suaviza';
import type { Quien, Teatro } from '../../figuras/teatro';
import { diaMes, horasMinutos, km } from '../../formato';
import { useAjustes } from '../../ui/ajustes';
import { fondoEscena } from '../../ui/colores';
import { EnlaceActividad } from '../../ui/EnlaceActividad';
import { Escenario, Figura } from '../../ui/Figura';
import { TiraAnual } from '../../ui/TiraAnual';

function useDias(papel: Papel, anio: number) {
  return useMemo(() => ({ horas: horasPorDia(papel.actividades, anio), dias: porDia(papel.actividades) }), [papel, anio]);
}

const diaN = (anio: number, i: number) => diaDe(Date.UTC(anio, 0, 1) + Math.round(i) * DIA_MS);
const mide = (a: Actividad) => `${horasMinutos(a.duracion)}${a.distancia === null ? '' : `, ${km(a.distancia)}`}`;

function DiaElegido({ dia, lista }: { dia: string; lista: readonly Actividad[] }) {
  return (
    <p className="dia-elegido">
      <strong>{diaMes(dia)}</strong>
      {': '}
      {lista.length === 0
        ? 'descanso'
        : lista.slice(0, 2).map((a, i) => (
            <span key={a.id}>
              {i > 0 && '; '}
              <EnlaceActividad actividad={a} />, {mide(a)}
            </span>
          ))}
      {lista.length > 2 && ` y ${lista.length - 2} más`}
    </p>
  );
}
const enTexto = (dia: string, lista: readonly Actividad[]) => `${diaMes(dia)}: ${lista.length === 0 ? 'descanso' : lista.map(mide).join('; ')}`;

interface Props {
  papel: Papel;
  anio: number;
  quien: Quien;
}

/** Cualquier deporte: la figura haciéndolo y el año debajo. */
export function Deporte({ papel, anio, quien }: Props) {
  const { horas, dias } = useDias(papel, anio);
  const [elegido, setElegido] = useState<number | null>(null);
  const i = elegido ?? masAlto(horas) ?? 0;
  const dia = diaN(anio, i);
  const lista = dias.get(dia) ?? [];
  const { titulo, texto } = titular(papel);
  return (
    <section className="escena" style={{ background: fondoEscena(papel.figura) }} aria-label={papel.nombre}>
      <Figura ejercicio={papel.figura} reparto={quien} x={0.69} cabeAncho={0.56} />
      <div className="escena-texto">
        <h2>{titulo}</h2>
        <p>{texto}</p>
      </div>
      <div className="escena-mandos">
        <DiaElegido dia={dia} lista={lista} />
        <TiraAnual etiqueta={`${papel.nombre}, día a día`} valores={horas} dia={i} texto={enTexto(dia, lista)} alCambiar={setElegido} />
      </div>
    </section>
  );
}

/** Días por segundo: paseando y recorriendo el año entero. */
const PASEO = 1.5;
const CARRERA = 9;

/** Lo andado en el año es una sierra, y alguien la recorre. */
export function Andar({ papel, anio, quien }: Props) {
  const { horas, dias } = useDias(papel, anio);
  const { quietas } = useAjustes();
  const inicial = useMemo(() => {
    const s = suaviza(horas);
    return Math.max(4, (masAlto(s) ?? 0) - 14);
  }, [horas]);
  const [dia, setDia] = useState(inicial);
  const [modo, setModo] = useState<'pasea' | 'recorre' | 'espera'>('pasea');
  const actual = useRef(inicial);
  const sierra = useRef<{ de: readonly number[]; teatro: Teatro; escena: Sierra } | null>(null);
  const fecha = diaN(anio, Math.floor(dia));
  const lista = dias.get(fecha) ?? [];
  const { titulo, texto } = titular(papel);

  const coloca = (d: number) => {
    actual.current = Math.min(horas.length - 1, Math.max(0, d));
    setDia(actual.current);
  };

  return (
    <section className="escena sierra" aria-label={papel.nombre}>
      <Escenario
        clave={`${modo} ${quien} ${horas.length} ${modo === 'espera' ? Math.round(dia * 4) : ''}`}
        alArrastrar={(f) => {
          setModo('espera');
          coloca(actual.current - f * 30);
        }}
        pinta={({ figuras, ancho, alto, dt, quieta }) => {
          if (sierra.current?.de !== horas || sierra.current.teatro !== figuras.teatro) {
            sierra.current = { de: horas, teatro: figuras.teatro, escena: new figuras.modulos.sierra.Sierra(figuras.teatro, horas) };
          }
          if (!quieta && modo !== 'espera') {
            const previo = Math.floor(actual.current);
            actual.current = Math.min(horas.length - 1, actual.current + dt * (modo === 'recorre' ? CARRERA : PASEO));
            // React solo se entera al cambiar de día.
            if (Math.floor(actual.current) !== previo) setDia(actual.current);
            if (actual.current >= horas.length - 1) setModo('espera');
          }
          return sierra.current.escena.pinta({ dia: actual.current, dt, quien, ancho, alto, x: ancho < alto ? 0.5 : 0.62 });
        }}
      />
      <div className="escena-texto">
        <h2>{titulo}</h2>
        <p>{texto}</p>
      </div>
      <div className="escena-mandos">
        <DiaElegido dia={fecha} lista={lista} />
        <div className="sierra-mandos">
          {!quietas && (
            <button
              type="button"
              className="boton"
              onClick={() => {
                if (modo === 'recorre') {
                  setModo('espera');
                  return;
                }
                coloca(0);
                setModo('recorre');
              }}
            >
              {modo === 'recorre' ? 'Parar' : 'Recorrer el año'}
            </button>
          )}
          <TiraAnual
            etiqueta="Andando, día a día"
            valores={horas}
            dia={dia}
            texto={enTexto(fecha, lista)}
            continua
            alCambiar={(d) => {
              setModo('espera');
              coloca(d);
            }}
          />
        </div>
      </div>
    </section>
  );
}
