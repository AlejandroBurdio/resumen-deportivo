import { useMemo, useState } from 'react';
import { CLAVES_METRICA, METRICAS, porDia, rachaMasLarga, suma } from '../calculo/resumen';
import { deportesDe, filtra, filtrosAnioAnterior } from '../estado/filtros';
import { con, diaMes, fechaLarga, horaCorta, horasMinutos, km, num, SIN_DATOS } from '../formato';
import { EnlaceActividad } from '../ui/EnlaceActividad';
import { Esfera } from '../ui/Esfera';
import { Leyenda, Marca } from '../ui/Piezas';
import type { PropsVista } from './tipos';

function Cambio({ ahora, antes, anio }: { ahora: number | null; antes: number | null; anio: number }) {
  if (ahora === null || antes === null || antes === 0) return <p className="nota">{anio}: sin datos comparables</p>;
  const cambio = Math.round((ahora / antes - 1) * 100);
  const signo = cambio > 0 ? '▲' : cambio < 0 ? '▼' : '=';
  return (
    <p className="nota">
      <span aria-hidden="true">{signo} </span>
      {cambio === 0 ? 'Igual que' : `${num(Math.abs(cambio))} % ${cambio > 0 ? 'más' : 'menos'} que`} en {anio}
    </p>
  );
}

export function Resumen({ datos, actividades, filtros }: PropsVista) {
  const [elegido, setElegido] = useState<string | null>(null);
  const anio =
    filtros.anio === 'todos' ? Number((actividades.at(-1)?.dia ?? datos.dias.at(-1)?.dia ?? '2000').slice(0, 4)) : filtros.anio;
  const delAnio = useMemo(() => actividades.filter((a) => a.dia.startsWith(`${anio}-`)), [actividades, anio]);
  const racha = useMemo(() => rachaMasLarga(actividades), [actividades]);

  const anteriores = useMemo(() => {
    const f = filtrosAnioAnterior(filtros, datos.actividades.at(-1)?.dia);
    if (!f || !datos.actividades.some((a) => a.dia.startsWith(`${f.anio ?? ''}-`))) return null;
    return filtra(datos.actividades, f);
  }, [datos, filtros]);

  const dia = elegido?.startsWith(`${anio}-`) ? elegido : null;
  const delDia = dia === null ? [] : (porDia(delAnio).get(dia) ?? []);

  return (
    <div className="resumen">
      <div className="reloj" data-tema="oscuro">
        <Esfera anio={anio} actividades={delAnio} elegido={dia} alElegir={setElegido} />
        <Leyenda deportes={deportesDe(delAnio)} />
      </div>

      <div className="resumen-lado">
        <dl className="cifras">
          {CLAVES_METRICA.map((m) => {
            const total = suma(actividades, m);
            return (
              <div key={m}>
                <dt>{METRICAS[m].nombre}</dt>
                <dd>
                  <strong data-metrica={m}>
                    {num(total)}
                    {total !== null && <small> {METRICAS[m].unidad}</small>}
                  </strong>
                  {anteriores && typeof filtros.anio === 'number' && (
                    <Cambio ahora={total} antes={suma(anteriores, m)} anio={filtros.anio - 1} />
                  )}
                </dd>
              </div>
            );
          })}
          <div>
            <dt>Racha más larga</dt>
            <dd>
              <strong>{racha === null ? SIN_DATOS : con(racha.dias, racha.dias === 1 ? 'día' : 'días')}</strong>
              {racha && racha.dias > 1 && (
                <p className="nota">
                  {diaMes(racha.desde)} – {diaMes(racha.hasta)}
                </p>
              )}
            </dd>
          </div>
        </dl>
        {typeof filtros.anio === 'number' && !anteriores && (
          <p className="nota">No hay actividades de {filtros.anio - 1} con las que comparar.</p>
        )}

        <section className="dia" aria-live="polite" aria-label="Día elegido">
          {dia === null ? (
            <p className="nota">Elige un día en la esfera para ver qué hiciste. También con las flechas del teclado.</p>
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
  );
}
