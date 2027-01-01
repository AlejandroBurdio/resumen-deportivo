import { useEffect, useMemo, useState } from 'react';
import { curiosidades, deportesPorHoras } from '../calculo/curiosidades';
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
import { colorDeporte } from '../ui/colores';
import { EnlaceActividad } from '../ui/EnlaceActividad';
import { Esfera } from '../ui/Esfera';
import { useCuenta } from '../ui/movimiento';
import { Leyenda, Marca } from '../ui/Piezas';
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

export function Resumen({ datos, actividades, filtros }: PropsVista) {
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
  const irAMes = (m: number) => {
    const mes = `${anio}-${String(m + 1).padStart(2, '0')}`;
    const repetido = mesUnico(filtros.desde, filtros.hasta) === mes;
    cambiaFiltros(repetido ? { desde: null, hasta: null } : { anio, ...limitesMes(mes) }, true);
  };

  return (
    <div className="resumen">
      <div className="tablero" data-tema="oscuro">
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
            {hasta === null ? '▶ Ver pasar el año' : '■ Parar'}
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

      {actividades.length > 0 && (
        <a
          className="invitacion"
          data-tema="oscuro"
          // El color de tu deporte principal, como en el vídeo.
          style={{ background: colorDeporte(deportesPorHoras(actividades)[0]?.deporte ?? 'otros') }}
          href={escribeRuta('historia', null, crudos)}>
          <span>
            <strong>Tu {typeof filtros.anio === 'number' ? filtros.anio : 'año'}, en vídeo</strong>
            <span>Míralo, elige las escenas y descárgalo para compartirlo.</span>
          </span>
          <span className="boton" aria-hidden="true">
            ▶ Ver
          </span>
        </a>
      )}

      {datosCuriosos.length > 0 && (
        <section>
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
        <p className="nota">No hay actividades de {filtros.anio - 1} con las que comparar.</p>
      )}
    </div>
  );
}
