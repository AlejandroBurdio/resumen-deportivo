import { useEffect, useMemo, useRef, useState } from 'react';
import { curiosidades } from '../calculo/curiosidades';
import { movimientosDe, papeles, type Papel } from '../calculo/escenas';
import {
  CLAVES_METRICA,
  limitesMes,
  METRICAS,
  mesesDe,
  mesUnico,
  porDia,
  rachaMasLarga,
  suma,
  type ClaveMetrica,
} from '../calculo/resumen';
import type { Actividad } from '../datos/modelo';
import { deportesDe, filtra, filtrosAnioAnterior } from '../estado/filtros';
import { cambiaFiltros, escribeRuta, useRuta } from '../estado/ruta';
import { con, diaMes, fechaLarga, horaCorta, horasMinutos, km, num, SIN_DATOS } from '../formato';
import { quienSale, useAjustes } from '../ui/ajustes';
import { fondoEscena } from '../ui/colores';
import { EnlaceActividad } from '../ui/EnlaceActividad';
import { Esfera } from '../ui/Esfera';
import { Figura } from '../ui/Figura';
import { sinMovimiento, useCuenta } from '../ui/movimiento';
import { Leyenda, Marca } from '../ui/Piezas';
import { Discos } from './escenas/Discos';
import { Estudio } from './escenas/Estudio';
import { Movimientos } from './escenas/Movimientos';
import { Andar, Deporte } from './escenas/Salidas';
import type { PropsVista } from './tipos';

function Cambio({ ahora, antes, anio }: { ahora: number | null; antes: number | null; anio: number }) {
  if (ahora === null || antes === null || antes === 0) return <span className="nota">{anio}: sin datos comparables</span>;
  const cambio = Math.round((ahora / antes - 1) * 100);
  const signo = cambio > 0 ? '▲' : cambio < 0 ? '▼' : '=';
  return (
    <span className="nota">
      <span aria-hidden="true">{signo} </span>
      {cambio === 0 ? 'Igual que' : `${num(Math.abs(cambio))} % ${cambio > 0 ? 'más' : 'menos'} que`} en {anio}
    </span>
  );
}

/** Perfil del año, mes a mes. Es un adorno: los valores están en Gráficas. */
function Mini({ actividades, anio, metrica }: { actividades: readonly Actividad[]; anio: number; metrica: ClaveMetrica }) {
  const valores = useMemo(() => {
    const meses = Map.groupBy(actividades, (a) => a.dia.slice(0, 7));
    return mesesDe([], anio).map((m) => suma(meses.get(m) ?? [], metrica) ?? 0);
  }, [actividades, anio, metrica]);
  const maximo = Math.max(1e-9, ...valores);
  return (
    <span className="mini" aria-hidden="true">
      {valores.map((v, i) => (
        <span key={i} style={{ height: `${Math.max(6, (v / maximo) * 100)}%` }} />
      ))}
    </span>
  );
}

function Cifra({ metrica, total }: { metrica: ClaveMetrica; total: number | null }) {
  const valor = useCuenta(total);
  return (
    <strong data-metrica={metrica}>
      {num(valor)}
      {valor !== null && <small> {METRICAS[metrica].unidad}</small>}
    </strong>
  );
}

const DURACION_REPRODUCCION = 10_000;

/** Número de días del año ya recorridos, o null si no se está reproduciendo. */
function useReproduccion(total: number) {
  const [inicio, setInicio] = useState<number | null>(null);
  const [dias, setDias] = useState(0);
  useEffect(() => {
    if (inicio === null) return;
    let cuadro = requestAnimationFrame(function avanza(ahora) {
      const n = Math.max(0, Math.floor(((ahora - inicio) / DURACION_REPRODUCCION) * total));
      if (n > total) {
        setInicio(null);
        return;
      }
      setDias(n);
      cuadro = requestAnimationFrame(avanza);
    });
    return () => {
      cancelAnimationFrame(cuadro);
    };
  }, [inicio, total]);
  return {
    hasta: inicio === null ? null : dias,
    alterna: () => {
      setDias(0);
      setInicio(inicio === null ? performance.now() : null);
    },
  };
}

/** Barra fija con los deportes: dice en cuál estás y lleva a los demás. */
function Programa({ lista, raiz }: { lista: readonly Papel[]; raiz: React.RefObject<HTMLDivElement | null> }) {
  const [visible, setVisible] = useState('');
  const clave = lista.map((p) => p.clave).join();
  useEffect(() => {
    const actos = raiz.current?.querySelectorAll<HTMLElement>('[data-acto]') ?? [];
    const mira = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) if (e.isIntersecting) setVisible((e.target as HTMLElement).dataset.acto ?? '');
      },
      // Cuenta la escena que cruza el centro de la pantalla.
      { rootMargin: '-50% 0px -50% 0px' },
    );
    actos.forEach((x) => { mira.observe(x); });
    return () => {
      mira.disconnect();
    };
  }, [raiz, clave]);
  return (
    <nav className="programa" aria-label="Deportes del año">
      {lista.map((p) => (
        <button
          key={p.clave}
          type="button"
          aria-current={p.clave === visible ? 'true' : undefined}
          onClick={() => {
            const acto = [...(raiz.current?.querySelectorAll<HTMLElement>('[data-acto]') ?? [])].find((x) => x.dataset.acto === p.clave);
            acto?.scrollIntoView({ behavior: sinMovimiento() ? 'auto' : 'smooth' });
          }}
        >
          {p.nombre}
          {p.horas !== null && `, ${con(p.horas, 'h')}`}
        </button>
      ))}
    </nav>
  );
}

export function Resumen({ datos, actividades, filtros, cliente }: PropsVista) {
  const raiz = useRef<HTMLDivElement>(null);
  const { elenco } = useAjustes();
  const reparto = useMemo(() => papeles(actividades), [actividades]);
  const box = reparto.find((p) => p.clave === 'fuerza');
  const ejercicios = useMemo(() => movimientosDe(box?.actividades ?? []), [box]);
  const [elegido, setElegido] = useState<string | null>(null);
  const [metrica, setMetrica] = useState<ClaveMetrica>('horas');
  const { filtros: crudos } = useRuta();
  const anio =
    filtros.anio === 'todos' ? Number((actividades.at(-1)?.dia ?? datos.dias.at(-1)?.dia ?? '2000').slice(0, 4)) : filtros.anio;
  const { hasta, alterna } = useReproduccion(mesesDe([], anio).reduce((s, m) => s + Number(limitesMes(m).hasta.slice(8)), 0));
  const delAnio = useMemo(() => actividades.filter((a) => a.dia.startsWith(`${anio}-`)), [actividades, anio]);
  const racha = useMemo(() => rachaMasLarga(actividades), [actividades]);
  const datosCuriosos = useMemo(() => curiosidades(actividades, filtros.anio !== 'todos'), [actividades, filtros.anio]);

  const anteriores = useMemo(() => {
    const f = filtrosAnioAnterior(filtros, datos.actividades.at(-1)?.dia);
    if (!f || !datos.actividades.some((a) => a.dia.startsWith(`${f.anio ?? ''}-`))) return null;
    return filtra(datos.actividades, f);
  }, [datos, filtros]);

  const dia = elegido?.startsWith(`${anio}-`) ? elegido : null;
  const delDia = dia === null ? [] : (porDia(delAnio).get(dia) ?? []);
  const horas = suma(actividades, 'horas');
  const periodo = typeof filtros.anio === 'number' ? String(filtros.anio) : 'entrenos';
  const estrella = reparto[0];
  // En la apertura, un movimiento distinto del que viene justo después.
  const levanta = ejercicios.lista[0]?.figura === 'sentadilla' ? 'muerto' : 'sentadilla';
  const irAMes = (m: number) => {
    const mes = `${anio}-${String(m + 1).padStart(2, '0')}`;
    const repetido = mesUnico(filtros.desde, filtros.hasta) === mes;
    cambiaFiltros(repetido ? { desde: null, hasta: null } : { anio, ...limitesMes(mes) }, true);
  };

  return (
    <div className="resumen" ref={raiz}>
      <section className="escena apertura" style={{ background: fondoEscena(estrella?.figura ?? 'crossfit') }} aria-label="El año">
        <Figura
          ejercicio={estrella === undefined ? 'otros' : estrella.figura === 'crossfit' ? levanta : estrella.figura}
          reparto={elenco === 'alternan' ? 'dos' : elenco}
          x={0.68}
          cabeAncho={0.74}
        />
        <div className="escena-texto">
          <h1>{horas === null || horas < 1 ? `Tu ${periodo}` : `${con(horas, 'horas')} de ${periodo}`}</h1>
          <p>
            {actividades.length === 0
              ? 'Ninguna actividad cumple estos filtros.'
              : `${con(actividades.length, actividades.length === 1 ? 'actividad' : 'actividades')} en ${con(porDia(actividades).size, 'días')}. Baja y verás cada deporte.`}
          </p>
        </div>
      </section>

      {reparto.map((p, i) => {
        const quien = quienSale(elenco, i);
        return (
          <div key={p.clave} data-acto={p.clave}>
            {p.clave === 'fuerza' ? (
              <>
                <Movimientos {...ejercicios} total={p.actividades.length} quien={quien} />
                <Discos papel={p} quien={quienSale(elenco, i + 1)} />
                <Estudio papel={p} cliente={cliente} />
              </>
            ) : p.clave === 'paseo' && typeof filtros.anio === 'number' ? (
              <Andar key={anio} papel={p} anio={anio} quien={quien} />
            ) : (
              <Deporte key={anio} papel={p} anio={anio} quien={quien} />
            )}
          </div>
        );
      })}

      <div className="tablero" data-tema="oscuro">
        <div className="tablero-titulo">
          <h2>{anio}, día a día</h2>
        </div>
        <div className="reloj">
          <Esfera
            anio={anio}
            metrica={metrica}
            hasta={hasta}
            actividades={delAnio}
            elegido={dia}
            alElegir={setElegido}
            alElegirMes={irAMes}
          />
          <button type="button" className="boton suave reproducir" onClick={alterna} disabled={delAnio.length === 0}>
            {hasta === null ? 'Ver pasar el año' : 'Parar'}
          </button>
          <Leyenda deportes={deportesDe(delAnio)} />
        </div>

        <div className="resumen-lado">
          <ul className="cifras" aria-label="Totales. Elige uno para verlo en la esfera">
            {CLAVES_METRICA.map((m) => {
              const total = suma(actividades, m);
              return (
                <li key={m}>
                  <button
                    type="button"
                    aria-pressed={m === metrica}
                    onClick={() => {
                      setMetrica(m);
                    }}
                  >
                    <span className="cifra-nombre">{METRICAS[m].nombre}</span>
                    <Cifra metrica={m} total={total} />
                    {typeof filtros.anio === 'number' && <Mini actividades={actividades} anio={anio} metrica={m} />}
                    {anteriores && typeof filtros.anio === 'number' && (
                      <Cambio ahora={total} antes={suma(anteriores, m)} anio={filtros.anio - 1} />
                    )}
                  </button>
                </li>
              );
            })}
            <li className="cifra-racha">
              <span className="cifra-nombre">Racha más larga</span>
              <strong>{racha === null ? SIN_DATOS : con(racha.dias, racha.dias === 1 ? 'día' : 'días')}</strong>
              {racha && racha.dias > 1 && (
                <span className="nota">
                  {diaMes(racha.desde)} – {diaMes(racha.hasta)}
                </span>
              )}
            </li>
          </ul>

          <section className="dia" aria-live="polite" aria-label="Día elegido">
            {dia === null ? (
              <p className="nota">
                Toca un día de la esfera para ver qué hiciste, o el nombre de un mes para quedarte solo con él.
              </p>
            ) : (
              <>
                <h2>{fechaLarga(Date.parse(dia))}</h2>
                {delDia.length === 0 ? (
                  <p className="nota">Sin actividades con estos filtros.</p>
                ) : (
                  <ul>
                    {delDia.map((a) => (
                      <li key={a.id}>
                        <Marca deporte={a.deporte} />
                        <EnlaceActividad actividad={a} />
                        <span className="nota">
                          {horaCorta(a.inicioLocal)}, {horasMinutos(a.duracion)}
                          {a.distancia === null ? '' : `, ${km(a.distancia)}`}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>
        </div>
      </div>

      {datosCuriosos.length > 0 && (
        <section className="dicho">
          <h2>Dicho de otra forma</h2>
          <ul className="curiosidades">
            {datosCuriosos.map((c) => (
              <li key={c.clave}>
                <strong>{c.titulo}</strong>
                <span>{c.texto}</span>
                {c.mes !== undefined && mesUnico(filtros.desde, filtros.hasta) === null && (
                  <button
                    type="button"
                    className="enlace"
                    onClick={() => {
                      irAMes(c.mes ?? 0);
                    }}
                  >
                    Ver ese mes
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {typeof filtros.anio === 'number' && !anteriores && (
        <p className="nota sin-comparar">No hay actividades de {filtros.anio - 1} con las que comparar.</p>
      )}
      {actividades.length > 0 && (
        <a className="invitacion" href={escribeRuta('historia', null, crudos)}>
          <span>
            <strong>Tu {typeof filtros.anio === 'number' ? filtros.anio : 'año'}, en vídeo</strong>
            <span>Con estas mismas figuras. Elige las escenas y descárgalo para compartirlo.</span>
          </span>
          <span className="boton" aria-hidden="true">
            Ver el vídeo
          </span>
        </a>
      )}
      {reparto.length > 1 && <Programa lista={reparto} raiz={raiz} />}
    </div>
  );
}
