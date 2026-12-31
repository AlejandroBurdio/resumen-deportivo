import { useCallback, useEffect, useRef, useState } from 'react';
import { ClienteDatos } from './datos/cliente';
import type { Datos } from './datos/modelo';
import { Panel } from './Panel';
import { cambiaTema, useTema } from './ui/tema';
import { Inicio, type Carga } from './vistas/Inicio';

interface Abierto {
  datos: Datos;
  cliente: ClienteDatos;
  esDemo: boolean;
}

export function App() {
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const [carga, setCarga] = useState<Carga>({ fase: 'espera' });
  const enCurso = useRef<ClienteDatos | null>(null);
  const tema = useTema();

  useEffect(
    () => () => {
      enCurso.current?.cierra();
    },
    [],
  );

  const importa = useCallback(async (origen: () => Promise<Blob>, esDemo: boolean) => {
    enCurso.current?.cierra();
    const cliente = new ClienteDatos();
    enCurso.current = cliente;
    const vigente = () => enCurso.current === cliente;
    setCarga({ fase: 'leyendo', progreso: { fraccion: 0, mensaje: 'Abriendo el ZIP' } });
    try {
      const datos = await cliente.pide('importa', await origen(), (progreso) => {
        if (vigente()) setCarga({ fase: 'leyendo', progreso });
      });
      if (!vigente()) return;
      setAbierto({ datos, cliente, esDemo });
      setCarga({ fase: 'espera' });
    } catch (error) {
      if (!vigente()) return;
      cliente.cierra();
      enCurso.current = null;
      setCarga({ fase: 'error', mensaje: error instanceof Error ? error.message : 'No se ha podido leer el ZIP.' });
    }
  }, []);

  const cierra = () => {
    enCurso.current?.cierra();
    enCurso.current = null;
    setAbierto(null);
    setCarga({ fase: 'espera' });
    history.replaceState(null, '', window.location.pathname);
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
        {abierto?.esDemo && <span className="etiqueta">Datos de ejemplo</span>}
        <div className="cabecera-botones">
          <button
            type="button"
            className="boton suave"
            onClick={() => {
              cambiaTema(tema === 'oscuro' ? 'claro' : 'oscuro');
            }}
          >
            {tema === 'oscuro' ? 'Modo claro' : 'Modo oscuro'}
          </button>
          {abierto && (
            <button type="button" className="boton suave" onClick={cierra}>
              {abierto.esDemo ? 'Salir de la demo' : 'Cerrar mis datos'}
            </button>
          )}
        </div>
      </header>
      {abierto ? (
        <Panel datos={abierto.datos} cliente={abierto.cliente} />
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
      <footer>Proyecto independiente, no afiliado a Garmin</footer>
    </>
  );
}
