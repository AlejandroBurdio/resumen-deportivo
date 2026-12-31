import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { colecciones, columnasDe, principal, textoCelda, valorOrden, type Coleccion } from '../calculo/explorador';
import { compara } from '../calculo/tabla';
import type { ClienteDatos } from '../datos/cliente';
import type { Registro } from '../datos/lectura';
import { simplifica } from '../estado/filtros';
import { num, SIN_DATOS } from '../formato';
import { CabeceraOrdenable, Paginas } from '../ui/Paginas';
import { Selector, Vacio } from '../ui/Piezas';
import type { PropsVista } from './tipos';

const POR_PAGINA = 25;
const LARGO_CELDA = 80;

function tamano(bytes: number): string {
  return bytes < 1024 * 1024 ? `${num(Math.max(1, bytes / 1024))} KB` : `${num(bytes / 1024 / 1024, 1)} MB`;
}

const recorta = (t: string) => (t.length > LARGO_CELDA ? `${t.slice(0, LARGO_CELDA)}…` : t);

function Tabla({ coleccion }: { coleccion: Coleccion }) {
  const [busca, setBusca] = useState('');
  const buscado = useDeferredValue(simplifica(busca));
  const [orden, setOrden] = useState<{ columna: string; descendente: boolean } | null>(null);
  const [pedida, setPagina] = useState(0);
  const [abierto, setAbierto] = useState<Registro | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);

  const columnas = useMemo(() => columnasDe(coleccion.filas), [coleccion]);
  const conTexto = useMemo(
    () => coleccion.filas.map((fila) => ({ fila, texto: simplifica(JSON.stringify(fila)) })),
    [coleccion],
  );
  const filas = useMemo(() => {
    const encontradas = conTexto.filter((f) => f.texto.includes(buscado)).map((f) => f.fila);
    if (!orden) return encontradas;
    const { columna, descendente } = orden;
    return encontradas.sort((a, b) => compara(valorOrden(a[columna]), valorOrden(b[columna]), descendente));
  }, [buscado, conTexto, orden]);
  const paginas = Math.ceil(filas.length / POR_PAGINA);
  const pagina = Math.max(0, Math.min(pedida, paginas - 1));

  return (
    <>
      <label className="campo">
        <span>Buscar en los registros</span>
        <input type="search" value={busca} onChange={(e) => { setBusca(e.target.value); }} />
      </label>
      <p className="nota" role="status">
        {num(filas.length)} de {num(coleccion.filas.length)} registros
      </p>
      {filas.length === 0 ? (
        <Vacio>Ningún registro coincide con la búsqueda.</Vacio>
      ) : (
        <div className="desplazable" tabIndex={0} role="region" aria-label="Registros del fichero">
          <table>
            <thead>
              <tr>
                <th scope="col">Registro</th>
                {columnas.map((c) => (
                  <CabeceraOrdenable
                    key={c}
                    titulo={c}
                    activa={orden?.columna === c}
                    descendente={orden?.descendente ?? false}
                    alOrdenar={() => {
                      setOrden({ columna: c, descendente: orden?.columna === c && !orden.descendente });
                      setPagina(0);
                    }}
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA).map((fila, i) => (
                <tr key={i}>
                  <td>
                    <button
                      type="button"
                      className="orden enlace"
                      onClick={() => {
                        setAbierto(fila);
                        dialogo.current?.showModal();
                      }}
                    >
                      Ver {num(pagina * POR_PAGINA + i + 1)}
                    </button>
                  </td>
                  {columnas.map((c) => {
                    const t = textoCelda(fila[c]);
                    return t === null ? (
                      <td key={c} className="nota">
                        {SIN_DATOS}
                      </td>
                    ) : (
                      <td key={c}>{recorta(t)}</td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Paginas pagina={pagina} paginas={paginas} alCambiar={setPagina} />
      <dialog ref={dialogo} aria-label="Registro completo" onClose={() => { setAbierto(null); }}>
        <form method="dialog">
          <button className="boton suave">Cerrar</button>
        </form>
        <pre>{abierto && JSON.stringify(abierto, null, 2)}</pre>
      </dialog>
    </>
  );
}

type Lectura = { fase: 'leyendo' } | { fase: 'error'; mensaje: string } | { fase: 'listo'; colecciones: Coleccion[] };

function Fichero({ ruta, cliente }: { ruta: string; cliente: ClienteDatos }) {
  const [lectura, setLectura] = useState<Lectura>({ fase: 'leyendo' });
  const [camino, setCamino] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    cliente.pide('leeJson', ruta).then(
      (json) => {
        if (vigente) setLectura({ fase: 'listo', colecciones: colecciones(json) });
      },
      (error: unknown) => {
        if (vigente) setLectura({ fase: 'error', mensaje: error instanceof Error ? error.message : 'Error de lectura.' });
      },
    );
    return () => {
      vigente = false;
    };
  }, [cliente, ruta]);

  if (lectura.fase === 'leyendo') return <Vacio>Leyendo el fichero…</Vacio>;
  if (lectura.fase === 'error') return <p className="error" role="alert">{lectura.mensaje}</p>;
  const elegida = lectura.colecciones.find((c) => c.camino === camino) ?? principal(lectura.colecciones);
  if (!elegida) return <Vacio>El fichero está vacío.</Vacio>;
  return (
    <>
      {lectura.colecciones.length > 1 && (
        <Selector
          etiqueta="Lista dentro del fichero"
          valor={elegida.camino}
          opciones={lectura.colecciones.map((c) => [c.camino, `${c.camino || 'Raíz'} (${num(c.filas.length)})`] as const)}
          alCambiar={setCamino}
        />
      )}
      <Tabla key={elegida.camino} coleccion={elegida} />
    </>
  );
}

export function Explorador({ datos, cliente }: PropsVista) {
  const [elegido, setElegido] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const ficheros = datos.ficheros.filter((f) => simplifica(f.ruta).includes(simplifica(busca)));
  const nombre = (ruta: string) => ruta.split('/').at(-1) ?? ruta;

  return (
    <div className="explorador">
      <section className="panel" aria-label="Ficheros del ZIP">
        <h2>Ficheros JSON del ZIP</h2>
        <p className="nota">Se muestran enteros y sin convertir: los filtros de arriba no se aplican aquí.</p>
        <label className="campo">
          <span>Buscar un fichero</span>
          <input type="search" value={busca} onChange={(e) => { setBusca(e.target.value); }} />
        </label>
        <ul>
          {ficheros.map((f) => (
            <li key={f.ruta}>
              <button type="button" aria-pressed={f.ruta === elegido} onClick={() => { setElegido(f.ruta); }}>
                <span>{nombre(f.ruta)}</span>
                <span className="nota">
                  {f.ruta.split('/').slice(0, -1).at(-1) ?? 'Raíz'}, {tamano(f.bytes)}
                  {f.interpretado ? '' : ', no usado por el panel'}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {ficheros.length === 0 && <Vacio>Ningún fichero coincide.</Vacio>}
      </section>
      <section className="panel" aria-label="Contenido del fichero">
        {elegido === null ? (
          <Vacio>Elige un fichero para ver sus registros.</Vacio>
        ) : (
          <>
            <h2>{nombre(elegido)}</h2>
            <Fichero key={elegido} ruta={elegido} cliente={cliente} />
          </>
        )}
      </section>
    </div>
  );
}
