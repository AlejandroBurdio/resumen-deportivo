import { useMemo, useState } from 'react';
import { aCsv } from '../calculo/csv';
import { COLUMNAS, ordena, type ClaveColumna } from '../calculo/tabla';
import { EnlaceActividad } from '../ui/EnlaceActividad';
import { CabeceraOrdenable, Paginas } from '../ui/Paginas';
import { Marca, Vacio } from '../ui/Piezas';
import type { PropsVista } from './tipos';

const POR_PAGINA = 25;
const CLAVES = Object.keys(COLUMNAS) as ClaveColumna[];

function descarga(contenido: string, nombre: string): void {
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

export function Actividades({ actividades, filtros }: PropsVista) {
  const [orden, setOrden] = useState<{ columna: ClaveColumna; descendente: boolean }>({
    columna: 'fecha',
    descendente: true,
  });
  const [pedida, setPagina] = useState(0);
  const ordenadas = useMemo(() => ordena(actividades, orden.columna, orden.descendente), [actividades, orden]);
  const paginas = Math.ceil(ordenadas.length / POR_PAGINA);
  // Al filtrar puede haber menos páginas que la abierta.
  const pagina = Math.max(0, Math.min(pedida, paginas - 1));

  if (actividades.length === 0) return <Vacio>Ninguna actividad cumple estos filtros.</Vacio>;
  return (
    <div className="actividades">
      <button
        type="button"
        className="boton suave"
        onClick={() => {
          descarga(aCsv(ordenadas), `actividades-${filtros.anio}.csv`);
        }}
      >
        Exportar CSV
      </button>
      <div className="desplazable" tabIndex={0} role="region" aria-label="Tabla de actividades">
        <table>
          <thead>
            <tr>
              {CLAVES.map((c) => (
                <CabeceraOrdenable
                  key={c}
                  titulo={COLUMNAS[c].titulo}
                  activa={orden.columna === c}
                  descendente={orden.descendente}
                  alOrdenar={() => {
                    setOrden({
                      columna: c,
                      descendente: orden.columna === c ? !orden.descendente : c !== 'nombre' && c !== 'deporte',
                    });
                    setPagina(0);
                  }}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {ordenadas.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA).map((a) => (
              <tr key={a.id}>
                {CLAVES.map((c) => (
                  <td key={c}>
                    {c === 'nombre' ? (
                      <EnlaceActividad actividad={a} />
                    ) : (
                      <>
                        {c === 'deporte' && <Marca deporte={a.deporte} />} {COLUMNAS[c].escribe(a)}
                      </>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginas pagina={pagina} paginas={paginas} alCambiar={setPagina} />
    </div>
  );
}
