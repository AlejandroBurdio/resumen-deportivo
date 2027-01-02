import { useCallback, useEffect, useRef, useState } from 'react';
import { borraTodo, guardaZip, recuperaZip } from './datos/almacen';
import { ClienteDatos } from './datos/cliente';
import type { Datos } from './datos/modelo';
import { limpiaFiltros } from './estado/ruta';
import { Navegacion, Panel } from './Panel';
import { cambiaAjustes, usaPerfil, useAjustes } from './ui/ajustes';
import { Segmentos } from './ui/Piezas';
import { cambiaTema, useTema } from './ui/tema';
import { Inicio, type Carga } from './vistas/Inicio';

interface Abierto {
  datos: Datos;
  cliente: ClienteDatos;
  esDemo: boolean;
  zip: Blob;
}

export function App() {
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const [carga, setCarga] = useState<Carga>({ fase: 'espera' });
  const enCurso = useRef<ClienteDatos | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const tema = useTema();
  const { eleccion, quietas } = useAjustes();
  const ajustes = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const cierraMenu = (e: Event) => {
      const menu = ajustes.current;
      if (menu && (e instanceof KeyboardEvent ? e.key === 'Escape' : !menu.contains(e.target as Node))) menu.open = false;
    };
    document.addEventListener('pointerdown', cierraMenu);
    document.addEventListener('keydown', cierraMenu);
    return () => {
      document.removeEventListener('pointerdown', cierraMenu);
      document.removeEventListener('keydown', cierraMenu);
    };
  }, []);

  const importa = useCallback(async (origen: () => Promise<Blob>, esDemo: boolean) => {
    enCurso.current?.cierra();
    const cliente = new ClienteDatos();
    enCurso.current = cliente;
    const vigente = () => enCurso.current === cliente;
    setMensaje('');
    setCarga({ fase: 'leyendo', progreso: { fraccion: 0, mensaje: 'Abriendo el ZIP' } });
    try {
      const zip = await origen();
      const datos = await cliente.pide('importa', zip, (progreso) => {
        if (vigente()) setCarga({ fase: 'leyendo', progreso });
      });
      if (!vigente()) return;
      usaPerfil(datos.sexo);
      setAbierto({ datos, cliente, esDemo, zip });
      setCarga({ fase: 'espera' });
    } catch (error) {
      if (!vigente()) return;
      cliente.cierra();
      enCurso.current = null;
      setCarga({ fase: 'error', mensaje: error instanceof Error ? error.message : 'No se ha podido leer el ZIP.' });
    }
  }, []);

  // Si en otra visita se activó el guardado, se abre directamente.
  useEffect(() => {
    let vigente = true;
    void recuperaZip().then((zip) => {
      if (!vigente || !zip || enCurso.current) return;
      setGuardado(true);
      void importa(() => Promise.resolve(zip), false);
    });
    return () => {
      vigente = false;
      enCurso.current?.cierra();
      enCurso.current = null;
    };
  }, [importa]);

  const alternaGuardado = async (activar: boolean) => {
    if (!abierto) return;
    // La casilla responde al momento; si falla, vuelve atrás.
    setGuardado(activar);
    try {
      if (activar) await guardaZip(abierto.zip);
      else await borraTodo();
      setMensaje(activar ? 'Datos guardados en este navegador.' : 'Los datos ya no están guardados.');
    } catch {
      setGuardado(!activar);
      setMensaje(
        activar
          ? 'No se han podido guardar: el navegador no lo permite o no queda espacio.'
          : 'No se han podido borrar los datos guardados. Cierra las demás pestañas de esta web y vuelve a intentarlo.',
      );
    }
  };

  const borra = async () => {
    try {
      await borraTodo();
    } catch {
      setMensaje('No se han podido borrar los datos guardados. Cierra las demás pestañas de esta web y vuelve a intentarlo.');
      return;
    }
    setGuardado(false);
    cierra();
    limpiaFiltros();
    setMensaje('Tus datos se han borrado de este navegador.');
  };

  const cierra = () => {
    enCurso.current?.cierra();
    enCurso.current = null;
    usaPerfil(null);
    setAbierto(null);
    setCarga({ fase: 'espera' });
    window.location.hash = '#/resumen';
  };

  const verDemo = () =>
    importa(async () => {
      const respuesta = await fetch(`${import.meta.env.BASE_URL}demo.zip`);
      if (!respuesta.ok) throw new Error('No se han podido cargar los datos de ejemplo.');
      return respuesta.blob();
    }, true);

  return (
    <>
      <header className="cabecera">
        <a href="#/resumen" className="titulo">
          Resumen deportivo
        </a>
        {abierto && <Navegacion />}
        {abierto?.esDemo && <span className="etiqueta">Datos de ejemplo</span>}
        <details className="ajustes" ref={ajustes}>
          <summary>Ajustes</summary>
          <div>
            <Segmentos
              etiqueta="Quién sale"
              valor={eleccion}
              opciones={[
                ['perfil', 'Según mi perfil'],
                ['alternan', 'Los dos'],
                ['chico', 'Chico'],
                ['chica', 'Chica'],
              ]}
              alCambiar={(v) => {
                cambiaAjustes({ eleccion: v });
              }}
            />
            {eleccion === 'perfil' && (
              <p className="nota">
                {!abierto
                  ? 'Al abrir tu ZIP saldrá quien diga tu perfil de Garmin.'
                  : abierto.datos.sexo === null
                    ? 'Estos datos no dicen el sexo: salen los dos.'
                    : `Sale ${abierto.datos.sexo === 'hombre' ? 'el chico' : 'la chica'}, según tu perfil de Garmin.`}
              </p>
            )}
            <label className="casilla">
              <input
                type="checkbox"
                checked={quietas}
                onChange={(e) => {
                  cambiaAjustes({ quietas: e.target.checked });
                }}
              />
              Figuras quietas
            </label>
            {abierto && !abierto.esDemo && (
              <label className="casilla">
                <input type="checkbox" checked={guardado} onChange={(e) => void alternaGuardado(e.target.checked)} />
                Guardar en este navegador
              </label>
            )}
            <button
              type="button"
              className="boton suave"
              onClick={() => {
                cambiaTema(tema === 'oscuro' ? 'claro' : 'oscuro');
              }}
            >
              {tema === 'oscuro' ? 'Modo claro' : 'Modo oscuro'}
            </button>
            {abierto?.esDemo && (
              <button type="button" className="boton suave" onClick={cierra}>
                Salir de la demo
              </button>
            )}
            {((abierto && !abierto.esDemo) || guardado) && (
              <button type="button" className="boton suave" onClick={() => void borra()}>
                Borrar mis datos
              </button>
            )}
          </div>
        </details>
      </header>
      <p className="mensaje" role="status">
        {mensaje}
      </p>
      {abierto ? (
        <Panel datos={abierto.datos} cliente={abierto.cliente} esDemo={abierto.esDemo} />
      ) : (
        <main>
          <Inicio
            carga={carga}
            alElegir={(fichero) => void importa(() => Promise.resolve(fichero), false)}
            alVerDemo={() => void verDemo()}
            alCancelar={cierra}
          />
        </main>
      )}
      <footer>
        <p>Proyecto independiente, no afiliado a Garmin</p>
        <p>
          Atletas y movimientos: <a href="https://quaternius.com" target="_blank" rel="noopener noreferrer">Quaternius</a>, dominio público
        </p>
      </footer>
    </>
  );
}
