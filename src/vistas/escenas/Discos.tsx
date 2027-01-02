import { useMemo, useRef, useState } from 'react';
import { claseDeBox, titular, type Papel } from '../../calculo/escenas';
import { masAlto } from '../../calculo/curiosidades';
import type { Pilas } from '../../figuras/pilas';
import type { Quien, Teatro } from '../../figuras/teatro';
import { con, horasMinutos, MESES, NOMBRES_MES, num } from '../../formato';
import { Escenario } from '../../ui/Figura';

const mesDe = (dia: string) => Number(dia.slice(5, 7)) - 1;

/** El año en el box: un disco por entreno, apilados por meses. */
export function Discos({ papel, quien }: { papel: Papel; quien: Quien }) {
  const meses = useMemo(
    () =>
      Array.from({ length: 12 }, (_, m) => {
        const suyas = papel.actividades.filter((a) => mesDe(a.dia) === m);
        return { n: suyas.length, duracion: suyas.reduce((s, a) => s + (a.duracion ?? 0), 0) };
      }),
    [papel],
  );
  const clases = useMemo(() => {
    const cuenta = new Map<string, { nombre: string; color: string; n: number }>();
    for (const a of papel.actividades) {
      const c = claseDeBox(a);
      const previa = cuenta.get(c.nombre);
      if (previa) previa.n++;
      else cuenta.set(c.nombre, { ...c, n: 1 });
    }
    return [...cuenta.values()].sort((a, b) => b.n - a.n);
  }, [papel]);
  const [elegido, setElegido] = useState<number | null>(null);
  const mes = elegido ?? masAlto(meses.map((m) => m.duracion)) ?? 0;
  const pilas = useRef<{ de: Papel; teatro: Teatro; escena: Pilas } | null>(null);
  const { titulo, texto } = titular(papel);
  const { n, duracion } = meses[mes] ?? { n: 0, duracion: 0 };

  return (
    <section className="escena" style={{ background: '#f9d257' }} aria-label="Entrenos por meses">
      <Escenario
        clave={`${papel.actividades.length} ${mes} ${quien}`}
        pinta={({ figuras, ancho, alto, t, dt, giro }) => {
          if (pilas.current?.de !== papel || pilas.current.teatro !== figuras.teatro) {
            const discos = papel.actividades.map((a) => ({ mes: mesDe(a.dia), duracion: a.duracion ?? 0, color: claseDeBox(a).color }));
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
        <ul className="discos-clases">
          {clases.map((c) => (
            <li key={c.nombre}>
              <span className="marca" style={{ background: c.color }} aria-hidden="true" />
              {c.nombre}, {num(c.n)}
            </li>
          ))}
        </ul>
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
