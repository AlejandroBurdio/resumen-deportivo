import { recordsDeDeporte, recordsGenerales, type Record } from '../calculo/records';
import { DEPORTES } from '../datos/deportes';
import { deportesDe } from '../estado/filtros';
import { fechaCorta } from '../formato';
import { EnlaceActividad } from '../ui/EnlaceActividad';
import { Logros } from '../ui/Logros';
import { Marca, Vacio } from '../ui/Piezas';
import type { PropsVista } from './tipos';

function Lista({ records }: { records: Record[] }) {
  return (
    <ul className="records">
      {records.map((r) => (
        <li key={r.titulo}>
          <EnlaceActividad actividad={r.actividad}>
            <span className="record-titulo">{r.titulo}</span>
            <strong>{r.valor}</strong>
            <span className="nota">
              <Marca deporte={r.actividad.deporte} /> {r.actividad.nombre ?? 'Actividad sin nombre'},{' '}
              {fechaCorta(r.actividad.inicioLocal)}
            </span>
          </EnlaceActividad>
        </li>
      ))}
    </ul>
  );
}

export function Records({ actividades }: PropsVista) {
  if (actividades.length === 0) return <Vacio>Ninguna actividad cumple estos filtros.</Vacio>;
  return (
    <div className="lista-records">
      <section>
        <h2>Logros</h2>
        <Logros actividades={actividades} />
      </section>
      <section>
        <h2>De todo el periodo</h2>
        <Lista records={recordsGenerales(actividades)} />
      </section>
      {deportesDe(actividades).map((d) => (
        <section key={d}>
          <h2>
            <Marca deporte={d} /> {DEPORTES[d]}
          </h2>
          <Lista records={recordsDeDeporte(actividades, d)} />
        </section>
      ))}
    </div>
  );
}
