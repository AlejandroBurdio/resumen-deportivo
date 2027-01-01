import { trazoSvg } from '../calculo/recorrido';
import { DEPORTES } from '../datos/deportes';
import { useRutas } from '../datos/rutas';
import { fechaCorta, km, num } from '../formato';
import { colorDeporte } from '../ui/colores';
import { EnlaceActividad } from '../ui/EnlaceActividad';
import { Vacio } from '../ui/Piezas';
import type { PropsVista } from './tipos';

/** Mural con la forma de todos los recorridos. */
export default function Rutas({ cliente, actividades }: PropsVista) {
  const { rutas, hechas, total } = useRutas(cliente, actividades);
  const terminado = hechas === total;
  if (terminado && rutas.length === 0) return <Vacio>Ninguna de estas actividades tiene recorrido grabado.</Vacio>;
  return (
    <div className="mural">
      <header>
        <h2>{terminado ? `${num(rutas.length)} ${rutas.length === 1 ? 'recorrido' : 'recorridos'}` : 'Dibujando tus recorridos'}</h2>
        {terminado ? (
          <p className="nota">Cada uno a su escala, sin mapa de fondo. Pulsa uno para abrir su actividad.</p>
        ) : (
          <progress max={total} value={hechas} aria-label="Recorridos leídos" />
        )}
      </header>
      <ul>
        {rutas.map(({ actividad: a, silueta }) => (
          <li key={a.id}>
            <EnlaceActividad actividad={a}>
              <svg viewBox="-6 -6 112 112" aria-hidden="true">
                <path d={trazoSvg(silueta)} pathLength={1} style={{ stroke: colorDeporte(a.deporte) }} />
              </svg>
              <span className="oculto">{DEPORTES[a.deporte]}, </span>
              <span className="mural-pie">
                {km(a.distancia)}
                <span className="nota">{fechaCorta(a.inicioLocal)}</span>
              </span>
            </EnlaceActividad>
          </li>
        ))}
      </ul>
    </div>
  );
}
