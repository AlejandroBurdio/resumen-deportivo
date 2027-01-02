import { useMemo, useRef, useState } from 'react';
import { movimientosDe, titular, type Papel } from '../../calculo/escenas';
import { masAlto } from '../../calculo/curiosidades';
import type { Pilas } from '../../figuras/pilas';
import type { Quien, Teatro } from '../../figuras/teatro';
import { escribeRuta, useRuta } from '../../estado/ruta';
import { con, horasMinutos, MESES, NOMBRES_MES } from '../../formato';
import { COLORES, fondoEscena } from '../../ui/colores';
import { Escenario } from '../../ui/Figura';

const mesDe = (dia: string) => Number(dia.slice(5, 7)) - 1;

/** Un deporte de gimnasio: un disco por entreno, apilados por meses. */
export function Discos({ papel, quien }: { papel: Papel; quien: Quien }) {
  const meses = useMemo(
    () =>
      Array.from({ length: 12 }, (_, m) => {
        const suyas = papel.actividades.filter((a) => mesDe(a.dia) === m);
        return { n: suyas.length, duracion: suyas.reduce((s, a) => s + (a.duracion ?? 0), 0) };
      }),
    [papel],
  );
  const conEjercicios = useMemo(() => movimientosDe(papel.actividades).lista.length > 0, [papel]);
  const { filtros } = useRuta();
  const [elegido, setElegido] = useState<number | null>(null);
  const mes = elegido ?? masAlto(meses.map((m) => m.duracion)) ?? 0;
  const pilas = useRef<{ de: Papel; teatro: Teatro; escena: Pilas } | null>(null);
  const { titulo, texto } = titular(papel);
  const { n, duracion } = meses[mes] ?? { n: 0, duracion: 0 };

  return (
    <section className="escena" style={{ background: fondoEscena(papel.figura) }} aria-label={`${papel.nombre}, mes a mes`}>
      <Escenario
        clave={`${papel.actividades.length} ${mes} ${quien}`}
        pinta={({ figuras, ancho, alto, t, dt, giro }) => {
          if (pilas.current?.de !== papel || pilas.current.teatro !== figuras.teatro) {
            const discos = papel.actividades.map((a) => ({ mes: mesDe(a.dia), duracion: a.duracion ?? 0, color: COLORES[papel.deporte] }));
            pilas.current = { de: papel, teatro: figuras.teatro, escena: new figuras.modulos.pilas.Pilas(figuras.teatro, discos) };
          }
          const vertical = ancho < alto;
          return pilas.current.escena.pinta({
            mes,
            t,
            dt,
            quien,
            ancho,
            alto,
            giro,
            x: vertical ? 0.5 : 0.66,
            y: vertical ? 0.56 : 0.52,
            cabeAncho: vertical ? 1 : 0.62,
          });
        }}
      />
      <div className="escena-texto">
        <h2>{titulo}</h2>
        <p>{texto}</p>
        {conEjercicios && (
          <a href={escribeRuta('actividades', null, { ...filtros, deportes: [papel.deporte] }, 'ejercicios')}>Ver qué ejercicios hiciste</a>
        )}
      </div>
      <div className="escena-mandos">
        <p aria-live="polite">
          <strong>{NOMBRES_MES[mes]}</strong>: {n === 0 ? 'sin entrenos' : `${con(n, n === 1 ? 'entreno' : 'entrenos')}, ${horasMinutos(duracion)}`}
        </p>
        <div className="meses-box" role="group" aria-label="Mes">
          {MESES.map((m, i) => (
            <button
              key={m}
              type="button"
              aria-pressed={i === mes}
              onClick={() => {
                setElegido(i);
              }}
            >
              {m}
              <span className="oculto">{NOMBRES_MES[i]?.slice(m.length)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
