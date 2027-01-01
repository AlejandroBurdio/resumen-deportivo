import { CLAVES_DEPORTE } from '../datos/deportes';
import { colorDeporte } from './colores';

// Dibujo decorativo: no representa los datos de nadie.
const MARCAS = Array.from({ length: 122 }, (_, i) => {
  const azar = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  const otro = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1;
  return { giro: (i / 122) * 360, largo: 0.3 + azar * 0.7, deporte: CLAVES_DEPORTE[Math.floor(otro * 7)] ?? 'carrera' };
});

export function Adorno() {
  return (
    <svg className="adorno" viewBox="-200 -200 400 400" aria-hidden="true">
      {MARCAS.map(({ giro, largo, deporte }) => (
        <g key={giro} transform={`rotate(${giro})`}>
          <line
            y1={-112}
            y2={-112 - largo * 76}
            pathLength={1}
            style={{ stroke: colorDeporte(deporte), animationDelay: `${giro * 4}ms` }}
          />
        </g>
      ))}
    </svg>
  );
}
