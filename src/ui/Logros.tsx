import { useMemo } from 'react';
import { logros } from '../calculo/logros';
import type { Actividad } from '../datos/modelo';

const RADIO = 42;

export function Logros({ actividades }: { actividades: readonly Actividad[] }) {
  const lista = useMemo(() => logros(actividades), [actividades]);
  return (
    <ul className="logros">
      {lista.map((l) => (
        <li key={l.clave} data-conseguido={l.nivel > 0}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            {/* Un tramo por nivel; el que está en marcha se llena según el avance. */}
            {Array.from({ length: l.niveles }, (_, i) => {
              const lleno = i < l.nivel ? 1 : i === l.nivel ? Math.max(0, l.avance) : 0;
              const tramo = 1 / l.niveles;
              const giro = `rotate(${i * tramo * 360 - 87} 50 50)`;
              const util = tramo - 0.035;
              return (
                <g key={i} transform={giro}>
                  <circle cx={50} cy={50} r={RADIO} pathLength={1} strokeDasharray={`${util} 1`} className="logro-fondo" />
                  {lleno > 0 && (
                    <circle cx={50} cy={50} r={RADIO} pathLength={1} strokeDasharray={`${util * lleno} 1`} className="logro-lleno" />
                  )}
                </g>
              );
            })}
            <text x={50} y={51}>
              {l.nivel}
            </text>
          </svg>
          <div>
            <h3>{l.titulo}</h3>
            <p>{l.valor}</p>
            <p className="nota">
              {`Nivel ${l.nivel} de ${l.niveles}. `}
              {l.siguiente === null ? 'Lo tienes todo.' : `Siguiente: ${l.siguiente}`}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
