import { useState } from 'react';
import type { Movimiento } from '../../calculo/escenas';
import type { Quien } from '../../figuras/teatro';
import { con, num } from '../../formato';
import { Figura } from '../../ui/Figura';
import { fondoEscena } from '../../ui/colores';

interface Props {
  lista: readonly Movimiento[];
  conEjercicios: number;
  total: number;
  quien: Quien;
}

const dias = (n: number) => con(n, n === 1 ? 'día' : 'días');

const NOMBRE_FIGURA: Record<string, string> = {
  sentadilla: 'una sentadilla',
  muerto: 'un peso muerto',
  dominadas: 'dominadas',
  flexiones: 'flexiones',
  jacks: 'jumping jacks',
  abdominales: 'abdominales',
};

/** Los ejercicios que reconoció el reloj: al elegir uno, el atleta se pone a hacerlo. */
export function Movimientos({ lista, conEjercicios, total, quien }: Props) {
  const [elegido, setElegido] = useState('');
  const m = lista.find((x) => x.clave === elegido) ?? lista[0];
  if (!m) return null;
  return (
    <section className="escena con-lista" style={{ background: fondoEscena('crossfit') }} aria-label="Ejercicios">
      <Figura ejercicio={m.figura} reparto={quien} x={0.52} cabeAncho={0.5} />
      <div className="escena-texto" aria-live="polite">
        <h2>{m.nombre}</h2>
        <p>
          {dias(m.dias)}
          {m.reps !== null && ` y ${num(m.reps)} repeticiones`}.
        </p>
        {m.parecido && <p className="menor">La figura hace {NOMBRE_FIGURA[m.figura] ?? 'algo parecido'}, que es lo más parecido que sabe.</p>}
        {m.figura === 'otros' && <p className="menor">Este aún no se lo sabe: solo mira el reloj.</p>}
      </div>
      <ul className="escena-lista">
        {lista.slice(0, 14).map((x) => (
          <li key={x.clave}>
            <button
              type="button"
              aria-pressed={x === m}
              onClick={() => {
                setElegido(x.clave);
              }}
            >
              <span>{x.nombre}</span> <span>{dias(x.dias)}</span>
            </button>
          </li>
        ))}
      </ul>
      {conEjercicios < total && (
        <p className="escena-pie menor">
          El reloj reconoció ejercicios en {num(conEjercicios)} de tus {num(total)} entrenos.
        </p>
      )}
    </section>
  );
}
