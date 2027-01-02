import { useMemo, useState } from 'react';
import { movimientosDe } from '../calculo/escenas';
import type { Actividad } from '../datos/modelo';
import { con, fechaCorta, num, SIN_DATOS } from '../formato';
import { quienSale, useAjustes } from '../ui/ajustes';
import { FONDO_ANIO } from '../ui/colores';
import { EnlaceActividad } from '../ui/EnlaceActividad';
import { Figura } from '../ui/Figura';
import { Paginas } from '../ui/Paginas';
import { Marca, Vacio } from '../ui/Piezas';

const dias = (n: number) => con(n, n === 1 ? 'día' : 'días');
const POR_PAGINA = 10;

const NOMBRE_FIGURA: Record<string, string> = {
  sentadilla: 'una sentadilla',
  muerto: 'un peso muerto',
  dominadas: 'dominadas',
  flexiones: 'flexiones',
  jacks: 'jumping jacks',
  abdominales: 'abdominales',
};

/** Los ejercicios que reconoció el reloj: al elegir uno, el atleta lo hace y debajo salen sus entrenos. */
export function Ejercicios({ actividades }: { actividades: readonly Actividad[] }) {
  const { elenco } = useAjustes();
  const { lista, conEjercicios } = useMemo(() => movimientosDe(actividades), [actividades]);
  const deGimnasio = useMemo(() => actividades.filter((a) => a.deporte === 'fuerza' || a.deporte === 'hiit').length, [actividades]);
  const [elegido, setElegido] = useState('');
  const [pedida, setPagina] = useState(0);
  const m = lista.find((x) => x.clave === elegido) ?? lista[0];
  if (!m) return <Vacio>El reloj no reconoció ejercicios en estas actividades.</Vacio>;
  const entrenos = m.entrenos.toReversed();
  const paginas = Math.ceil(entrenos.length / POR_PAGINA);
  const pagina = Math.max(0, Math.min(pedida, paginas - 1));
  return (
    <>
      <section className="escena con-lista ejercicios" style={{ background: FONDO_ANIO }} aria-label="Ejercicios">
        <Figura ejercicio={m.figura} reparto={quienSale(elenco, lista.indexOf(m))} x={0.52} cabeAncho={0.5} />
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
          {lista.map((x) => (
            <li key={x.clave}>
              <button
                type="button"
                aria-pressed={x === m}
                onClick={() => {
                  setElegido(x.clave);
                  setPagina(0);
                }}
              >
                <span>{x.nombre}</span> <span>{dias(x.dias)}</span>
              </button>
            </li>
          ))}
        </ul>
        {conEjercicios < deGimnasio && (
          <p className="escena-pie menor">
            El reloj reconoció ejercicios en {num(conEjercicios)} de {num(deGimnasio)} entrenos de fuerza y HIIT.
          </p>
        )}
      </section>
      <section className="ejercicios-entrenos" aria-labelledby="ejercicios-entrenos">
        <h2 id="ejercicios-entrenos">Entrenos con {m.nombre.toLowerCase()}</h2>
        <div className="desplazable" tabIndex={0} role="region" aria-label="Tabla de entrenos">
          <table>
            <thead>
              <tr>
                <th scope="col">Fecha</th>
                <th scope="col">Actividad</th>
                <th scope="col">Series</th>
                <th scope="col">Repeticiones</th>
              </tr>
            </thead>
            <tbody>
              {entrenos.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA).map((e) => (
                <tr key={e.actividad.id}>
                  <td>{fechaCorta(e.actividad.inicioLocal)}</td>
                  <td>
                    <Marca deporte={e.actividad.deporte} /> <EnlaceActividad actividad={e.actividad} />
                  </td>
                  <td>{e.series === 0 ? SIN_DATOS : num(e.series)}</td>
                  <td>{e.reps === null ? SIN_DATOS : num(e.reps)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Paginas pagina={pagina} paginas={paginas} alCambiar={setPagina} />
      </section>
    </>
  );
}
