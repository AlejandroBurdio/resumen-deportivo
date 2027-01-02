import { useEffect, useMemo, useRef, useState } from 'react';
import { movimientosDe, titular, type Papel } from '../../calculo/escenas';
import { masAlto } from '../../calculo/curiosidades';
import { estudia, FUERTE, GUIAS, PASO_CURVA, type Curva, type Tipo, type Wod } from '../../calculo/wod';
import type { ClienteDatos } from '../../datos/cliente';
import type { Actividad } from '../../datos/modelo';
import { usePulsos } from '../../datos/pulsos';
import type { Pilas } from '../../figuras/pilas';
import type { Quien, Teatro } from '../../figuras/teatro';
import { escribeRuta, useRuta } from '../../estado/ruta';
import { con, diaMes, horasMinutos, MESES, NOMBRES_MES, num } from '../../formato';
import { COLOR_TIPO, fondoEscena, SIN_TIPO } from '../../ui/colores';
import { EnlaceActividad } from '../../ui/EnlaceActividad';
import { Escenario } from '../../ui/Figura';

const mesDe = (dia: string) => Number(dia.slice(5, 7)) - 1;
const [ANCHO, ALTO] = [600, 150];

interface Estudiado {
  curva: Curva;
  wod: Wod;
  tipo: Tipo;
}

function CurvaPulso({ curva, wod, maximo }: Estudiado & { maximo: number }) {
  const minimo = Math.min(...curva.filter((p) => p !== null)) - 6;
  const x = (i: number) => (i / Math.max(1, curva.length - 1)) * ANCHO;
  const y = (p: number) => ALTO - 4 - ((p - minimo) / (maximo + 4 - minimo)) * (ALTO - 12);
  let d = '';
  let sigue = false;
  curva.forEach((p, i) => {
    if (p !== null) d += `${sigue ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p).toFixed(1)}`;
    sigue = p !== null;
  });
  return (
    <svg
      className="curva"
      viewBox={`0 0 ${ANCHO} ${ALTO}`}
      role="img"
      aria-label={`Pulso del entreno: ${horasMinutos(wod.fuerte)} por encima del 80 % de tu máximo, el tramo más largo de ${horasMinutos(wod.tramo)}`}
    >
      {wod.tramo >= 60 && <rect x={x(wod.desde / PASO_CURVA)} y={0} width={Math.max(3, x(wod.tramo / PASO_CURVA))} height={ALTO} />}
      <line x1={0} x2={ANCHO} y1={y(maximo * FUERTE)} y2={y(maximo * FUERTE)} />
      <path d={d} />
    </svg>
  );
}

const masLargo = (lista: readonly Actividad[]) => lista.reduce<Actividad | undefined>((m, a) => (m && (m.duracion ?? 0) >= (a.duracion ?? 0) ? m : a), undefined);

interface Props {
  papel: Papel;
  quien: Quien;
  maximo: number | null;
  cliente: ClienteDatos;
}

/** Un deporte de gimnasio: un disco por entreno, apilados por meses y con el color de cómo fue según el pulso. */
export function Discos({ papel, quien, maximo, cliente }: Props) {
  const guia = papel.clave === 'hiit' ? GUIAS.hiit : GUIAS.fuerza;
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

  const { curvas, hechas, total } = usePulsos(cliente, papel.actividades, activo && maximo !== null);
  const estudio = useMemo(() => {
    const m = new Map<string, Estudiado>();
    if (maximo === null) return m;
    for (const { actividad, curva } of curvas) {
      const wod = estudia(curva, maximo);
      m.set(actividad.id, { curva, wod, tipo: guia.tipoDe(wod) });
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `curvas` es nueva en cada pintado; su longitud dice si cambia
  }, [curvas.length, papel, maximo, guia]);
  const tipoDe = (a: Actividad) => estudio.get(a.id)?.tipo ?? null;

  const [filtro, setFiltro] = useState<Tipo | null>(null);
  const [pedido, setPedido] = useState<string | null>(null);
  const [mesPedido, setMesPedido] = useState<number | null>(null);
  const { filtros } = useRuta();
  const conEjercicios = useMemo(() => movimientosDe(papel.actividades).lista.length > 0, [papel]);

  const visibles = filtro === null ? papel.actividades : papel.actividades.filter((a) => tipoDe(a) === filtro);
  const duraciones = Array.from({ length: 12 }, (_, m) => visibles.reduce((s, a) => s + (mesDe(a.dia) === m ? (a.duracion ?? 0) : 0), 0));
  const mes = mesPedido ?? masAlto(duraciones) ?? 0;
  const delMes = visibles.filter((a) => mesDe(a.dia) === mes);
  const elegido = delMes.find((a) => a.id === pedido) ?? masLargo(delMes);
  const detalle = elegido && estudio.get(elegido.id);

  const pilas = useRef<{ de: Papel; teatro: Teatro; escena: Pilas } | null>(null);
  const { titulo, texto } = titular(papel);

  return (
    <section ref={seccion} className="escena discos" style={{ background: fondoEscena(papel.figura) }} aria-label={`${papel.nombre}, mes a mes`}>
      <Escenario
        clave={`${papel.actividades.length} ${mes} ${quien} ${estudio.size} ${filtro ?? ''} ${elegido?.id ?? ''}`}
        alTocar={(x, y) => {
          const a = papel.actividades[pilas.current?.escena.toca(x, y) ?? -1];
          if (!a) return;
          if (filtro !== null && tipoDe(a) !== filtro) setFiltro(null);
          setMesPedido(mesDe(a.dia));
          setPedido(a.id);
        }}
        pinta={({ figuras, ancho, alto, t, dt, giro, vertical }) => {
          if (pilas.current?.de !== papel || pilas.current.teatro !== figuras.teatro) {
            const discos = papel.actividades.map((a) => ({ mes: mesDe(a.dia), duracion: a.duracion ?? 0, color: SIN_TIPO }));
            pilas.current = { de: papel, teatro: figuras.teatro, escena: new figuras.modulos.pilas.Pilas(figuras.teatro, discos) };
          }
          const { escena } = pilas.current;
          papel.actividades.forEach((a, i) => {
            const tipo = tipoDe(a);
            escena.viste(i, tipo === null ? SIN_TIPO : COLOR_TIPO[tipo], filtro === null || tipo === filtro, a === elegido);
          });
          return escena.pinta({ mes, t, dt, quien, ancho, alto, giro, x: vertical ? 0.5 : 0.69, y: vertical ? 0.52 : 0.4, cabeAncho: vertical ? 1 : 0.56, cabeAlto: vertical ? 1 : 0.8 });
        }}
      />
      <div className="escena-texto">
        <h2>{titulo}</h2>
        <p>{texto}</p>
        {conEjercicios && (
          <a href={escribeRuta('actividades', null, { ...filtros, deportes: [papel.deporte] }, 'ejercicios')}>Ver qué ejercicios hiciste</a>
        )}
      </div>

        {estudio.size > 0 && (
          <div className="discos-tipos" role="group" aria-label="Tipo de entreno">
            <button
              type="button"
              aria-pressed={filtro === null}
              onClick={() => {
                setFiltro(null);
              }}
            >
              Todos <span>{num(papel.actividades.length)}</span>
            </button>
            {guia.tipos.map(({ nombre }, i) => {
              const tipo = i as Tipo;
              const n = papel.actividades.filter((a) => tipoDe(a) === tipo).length;
              return n === 0 ? null : (
                <button
                  key={nombre}
                  type="button"
                  aria-pressed={filtro === tipo}
                  onClick={() => {
                    setFiltro(tipo);
                    setMesPedido(null);
                    setPedido(null);
                  }}
                >
                  <span className="disco" style={{ background: COLOR_TIPO[tipo] }} aria-hidden="true" />
                  {nombre} <span>{num(n)}</span>
                </button>
              );
            })}
          </div>
        )}
      <div className="escena-mandos">
        <div className="meses-box" role="group" aria-label="Mes">
          {MESES.map((m, i) => (
            <button
              key={m}
              type="button"
              aria-pressed={i === mes}
              onClick={() => {
                setMesPedido(i);
                setPedido(null);
              }}
            >
              {m}
              <span className="oculto">{NOMBRES_MES[i]?.slice(m.length)}</span>
            </button>
          ))}
        </div>
        <div className="discos-dias">
          <p aria-live="polite">
            <strong>{NOMBRES_MES[mes]}</strong>: {delMes.length === 0 ? 'sin entrenos' : `${con(delMes.length, delMes.length === 1 ? 'entreno' : 'entrenos')}, ${horasMinutos(duraciones[mes] ?? 0)}`}
          </p>
          <div role="group" aria-label={`Entrenos de ${NOMBRES_MES[mes]?.toLowerCase() ?? ''}`}>
            {delMes.map((a) => {
              const tipo = tipoDe(a);
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={a === elegido}
                  onClick={() => {
                    setMesPedido(mes);
                    setPedido(a.id);
                  }}
                >
                  <span className="disco" style={{ background: tipo === null ? SIN_TIPO : COLOR_TIPO[tipo] }} aria-hidden="true" />
                  {Number(a.dia.slice(8))}
                  <span className="oculto">
                    {' '}
                    de {NOMBRES_MES[mes]?.toLowerCase()}, {horasMinutos(a.duracion)}
                    {tipo !== null && `, ${guia.tipos[tipo].nombre.toLowerCase()}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="discos-detalle">
        {elegido && (
          <div className="discos-ficha" aria-live="polite">
            <p>
              <strong>{diaMes(elegido.dia)}</strong>: <EnlaceActividad actividad={elegido} />, {horasMinutos(elegido.duracion)}
            </p>
            {detalle && maximo !== null ? (
              <>
                <CurvaPulso {...detalle} maximo={maximo} />
                <p className="menor">
                  <strong>{guia.tipos[detalle.tipo].nombre}.</strong> {guia.tipos[detalle.tipo].explica}
                </p>
              </>
            ) : (
              hechas >= total && <p className="menor">Sin pulso suficiente para saber cómo fue.</p>
            )}
          </div>
        )}
        {maximo !== null && total > 0 && (
          <p className="menor" role="status">
            {hechas < total
              ? `Leyendo el pulso: ${num(hechas)} de ${num(total)}`
              : `El tipo sale de tu pulso, porque Garmin solo guarda «${papel.nombre}».${estudio.size < papel.actividades.length ? ` ${num(papel.actividades.length - estudio.size)} sin pulso suficiente.` : ''}`}
          </p>
        )}
      </div>
    </section>
  );
}
