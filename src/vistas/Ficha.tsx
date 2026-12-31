import { DEPORTES } from '../datos/deportes';
import type { Actividad } from '../datos/modelo';
import { con, fechaLarga, horaCorta, km, reloj, velocidad } from '../formato';
import { Marca } from '../ui/Piezas';

export default function Ficha({ actividad: a }: { actividad: Actividad }) {
  return (
    <article className="ficha">
      <h1>{a.nombre ?? 'Actividad sin nombre'}</h1>
      <p className="nota">
        <Marca deporte={a.deporte} /> {DEPORTES[a.deporte]}, {fechaLarga(a.inicioLocal)}, {horaCorta(a.inicioLocal)}
      </p>
      <dl className="cifras">
        <div><dt>Distancia</dt><dd>{km(a.distancia, 2)}</dd></div>
        <div><dt>Duración</dt><dd>{reloj(a.duracion)}</dd></div>
        <div><dt>Media</dt><dd>{velocidad(a.velocidadMedia, a.deporte)}</dd></div>
        <div><dt>Pulso medio</dt><dd>{con(a.pulsoMedio, 'ppm')}</dd></div>
      </dl>
    </article>
  );
}
