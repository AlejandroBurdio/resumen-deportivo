import { useEffect, useMemo, useRef, useState } from 'react';
import type { Papel } from '../../calculo/escenas';
import { CLASES, estudia, FUERTE, PASO_CURVA, pulsoDeReferencia, type ClaseWod, type Curva } from '../../calculo/wod';
import type { ClienteDatos } from '../../datos/cliente';
import type { Actividad } from '../../datos/modelo';
import { usePulsos } from '../../datos/pulsos';
import { con, diaMes, horasMinutos, num } from '../../formato';
import { EnlaceActividad } from '../../ui/EnlaceActividad';

const EXPLICA: Record<ClaseWod, string> = {
  seguido: 'Seis minutos o más sin bajar del 80 % de tu pulso máximo. Lo normal en un AMRAP o un WOD por tiempo.',
  rondas: 'El pulso sube fuerte, baja y vuelve a subir. Lo normal en un EMOM, un Tabata o rondas con descanso.',
  series: 'Sube y baja sin llegar arriba: levantar, descansar y repetir.',
  suave: 'Casi sin cambios y lejos de tu máximo: técnica, movilidad o recuperación.',
};
const ORDEN = Object.keys(CLASES) as ClaseWod[];
const [ANCHO, ALTO] = [600, 180];

interface Estudiado {
  actividad: Actividad;
  curva: Curva;
  wod: ReturnType<typeof estudia>;
}

function CurvaPulso({ de, maximo }: { de: Estudiado; maximo: number }) {
  const { curva, wod } = de;
  const minimo = Math.min(...curva.filter((p) => p !== null)) - 6;
  const x = (i: number) => (i / Math.max(1, curva.length - 1)) * ANCHO;
  const y = (p: number) => ALTO - 4 - ((p - minimo) / (maximo + 4 - minimo)) * (ALTO - 12);
  let d = '';
  let sigue = false;
  curva.forEach((p, i) => {
    if (p !== null) d += `${sigue ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p).toFixed(1)}`;
    sigue = p !== null;
  });
  const inicio = x(wod.desde / PASO_CURVA);
  return (
    <svg
      className="curva"
      viewBox={`0 0 ${ANCHO} ${ALTO}`}
      role="img"
      aria-label={`Pulso de ${de.actividad.nombre ?? 'el entreno'}: ${horasMinutos(wod.fuerte)} por encima del 80 % de tu máximo, el tramo más largo de ${horasMinutos(wod.tramo)}`}
    >
      {wod.tramo >= 60 && <rect x={inicio} y={0} width={Math.max(3, x(wod.tramo / PASO_CURVA))} height={ALTO} />}
      <line x1={0} x2={ANCHO} y1={y(maximo * FUERTE)} y2={y(maximo * FUERTE)} />
      <path d={d} />
    </svg>
  );
}

/** Lo que el pulso cuenta de cada WOD, porque el reloj no guarda qué tipo fue. */
export function Estudio({ papel, cliente }: { papel: Papel; cliente: ClienteDatos }) {
  const seccion = useRef<HTMLElement>(null);
  const [activo, setActivo] = useState(false);
  useEffect(() => {
    if (!seccion.current) return;
    // Leer cientos de FIT cuesta: se empieza cuando la persona se acerca.
    const mira = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) setActivo(true);
      },
      { rootMargin: '600px' },
    );
    mira.observe(seccion.current);
    return () => {
      mira.disconnect();
    };
  }, []);

  const { curvas, hechas, total } = usePulsos(cliente, papel.actividades, activo);
  const maximo = useMemo(() => pulsoDeReferencia(papel.actividades), [papel]);
  const listas = useMemo(() => {
    const porClase: Record<ClaseWod, Estudiado[]> = { seguido: [], rondas: [], series: [], suave: [] };
    if (maximo === null) return porClase;
    for (const { actividad, curva } of curvas) {
      const wod = estudia(curva, maximo);
      porClase[wod.clase].push({ actividad, curva, wod });
    }
    for (const l of Object.values(porClase)) l.sort((a, b) => b.wod.fuerte - a.wod.fuerte);
    return porClase;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `curvas` es nueva en cada pintado; su longitud dice si cambia
  }, [curvas.length, maximo]);
  const [clase, setClase] = useState<ClaseWod | null>(null);
  const [puesto, setPuesto] = useState(0);

  if (maximo === null || total === 0) return null;
  const elegida = clase ?? ORDEN.find((c) => listas[c].length > 0) ?? 'seguido';
  const lista = listas[elegida];
  const actual = lista[Math.min(puesto, lista.length - 1)];
  const mayor = Math.max(1, ...ORDEN.map((c) => listas[c].length));

  return (
    <section ref={seccion} className="escena estudio" aria-labelledby="estudio-titulo">
      <div className="escena-texto">
        <h2 id="estudio-titulo">Qué WODs haces, según tu pulso</h2>
        <p>Garmin guarda «HIIT» o «Fuerza», pero no si fue AMRAP, EMOM o por tiempo. Esto sale de mirar cómo sube y baja tu pulso en cada entreno.</p>
        <p className="menor" role="status">
          {hechas < total ? `Leyendo entrenos: ${num(hechas)} de ${num(total)}` : `${con(curvas.length, 'entrenos')} con pulso suficiente, de ${num(papel.actividades.length)}.`}
        </p>
      </div>
      <div className="estudio-datos">
        <ul className="estudio-clases">
          {ORDEN.map((c) => (
            <li key={c}>
              <button
                type="button"
                aria-pressed={c === elegida}
                disabled={listas[c].length === 0}
                onClick={() => {
                  setClase(c);
                  setPuesto(0);
                }}
              >
                <span>{CLASES[c]}</span>
                <span className="estudio-barra" aria-hidden="true">
                  <span style={{ width: `${(listas[c].length / mayor) * 100}%` }} />
                </span>
                <span>{num(listas[c].length)}</span>
              </button>
            </li>
          ))}
        </ul>
        <p>{EXPLICA[elegida]}</p>
        {actual && (
          <div className="estudio-wod">
            <CurvaPulso de={actual} maximo={maximo} />
            <p aria-live="polite">
              <strong>{diaMes(actual.actividad.dia)}</strong>: <EnlaceActividad actividad={actual.actividad} />, {horasMinutos(actual.actividad.duracion)}.{' '}
              {actual.wod.fuerte >= 60 ? `${horasMinutos(actual.wod.fuerte)} por encima del 80 %.` : 'Sin llegar al 80 %.'}
            </p>
            {lista.length > 1 && (
              <div className="controles">
                <button type="button" className="boton suave" disabled={puesto === 0} onClick={() => { setPuesto(puesto - 1); }}>
                  Más duro
                </button>
                <button type="button" className="boton suave" disabled={puesto >= lista.length - 1} onClick={() => { setPuesto(puesto + 1); }}>
                  Menos duro
                </button>
                <span className="menor">
                  {num(Math.min(puesto, lista.length - 1) + 1)} de {num(lista.length)}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
