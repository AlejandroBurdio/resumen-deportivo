import { useEffect, useState } from 'react';
import type { Progreso } from '../datos/modelo';
import { num } from '../formato';
import { useAjustes } from '../ui/ajustes';
import { fondoEscena } from '../ui/colores';
import { Figura } from '../ui/Figura';

export type Carga = { fase: 'espera' } | { fase: 'leyendo'; progreso: Progreso } | { fase: 'error'; mensaje: string };

interface Props {
  carga: Carga;
  alElegir: (fichero: File) => void;
  alVerDemo: () => void;
  alCancelar: () => void;
}

/** Lo que van haciendo en la portada y el color que les toca. */
const NUMEROS = [
  ['sentadilla', 'crossfit'],
  ['andar', 'andar'],
  ['bici', 'bici'],
  ['comba', 'crossfit'],
  ['correr', 'correr'],
  ['nadar', 'nadar'],
  ['senderismo', 'senderismo'],
  ['yoga', 'yoga'],
] as const;

export function Inicio({ carga, alElegir, alVerDemo, alCancelar }: Props) {
  const [encima, setEncima] = useState(false);
  const [numero, setNumero] = useState(0);
  const { elenco, quietas } = useAjustes();
  const [ejercicio, fondo] = NUMEROS[numero % NUMEROS.length] ?? NUMEROS[0];

  useEffect(() => {
    if (quietas) return;
    const reloj = setInterval(() => {
      setNumero((n) => n + 1);
    }, 6000);
    return () => {
      clearInterval(reloj);
    };
  }, [quietas]);

  // Vale soltar el ZIP en cualquier punto: si no, el navegador intentaría abrirlo.
  useEffect(() => {
    const alArrastrar = (e: DragEvent) => {
      e.preventDefault();
      setEncima(true);
    };
    const alSalir = (e: DragEvent) => {
      if (e.relatedTarget === null) setEncima(false);
    };
    const alSoltar = (e: DragEvent) => {
      e.preventDefault();
      setEncima(false);
      const fichero = e.dataTransfer?.files[0];
      if (fichero) alElegir(fichero);
    };
    window.addEventListener('dragover', alArrastrar);
    window.addEventListener('dragleave', alSalir);
    window.addEventListener('drop', alSoltar);
    return () => {
      window.removeEventListener('dragover', alArrastrar);
      window.removeEventListener('dragleave', alSalir);
      window.removeEventListener('drop', alSoltar);
    };
  }, [alElegir]);

  return (
    <div className="inicio">
      <section className="portada escena" style={{ background: fondoEscena(fondo) }}>
        <Figura ejercicio={ejercicio} reparto={elenco === 'alternan' ? 'dos' : elenco} x={0.73} cabeAncho={0.64} />
        <div className="escena-texto">
        <h1>Estos dos repiten tu año</h1>
        <p className="entrada">
          Dales tu exportación de Garmin Connect y harán cada deporte que hayas hecho, con tus números. El ZIP se lee en
          este navegador: no se sube a ningún sitio.
        </p>

        {carga.fase === 'leyendo' ? (
          <div className="soltar">
            <p role="status">{carga.progreso.mensaje}…</p>
            <progress max={1} value={carga.progreso.fraccion} aria-label="Progreso de la lectura" />
            <p className="nota">{num(carga.progreso.fraccion * 100)} %</p>
            <button type="button" className="boton suave" onClick={alCancelar}>
              Cancelar
            </button>
          </div>
        ) : (
          <label
            className="soltar"
            data-encima={encima}
          >
            <input
              type="file"
              accept=".zip,application/zip"
              className="oculto"
              onChange={(e) => {
                const fichero = e.target.files?.[0];
                e.target.value = '';
                if (fichero) alElegir(fichero);
              }}
            />
            <strong>Arrastra aquí tu ZIP</strong>
            <span className="boton">Elegir fichero</span>
          </label>
        )}
        {carga.fase === 'error' && (
          <p className="error" role="alert">
            {carga.mensaje}
          </p>
        )}
        {carga.fase !== 'leyendo' && (
          <p>
            ¿Aún no lo tienes?{' '}
            <button type="button" className="boton suave" onClick={alVerDemo}>
              Ver demo
            </button>
          </p>
        )}
        </div>
      </section>

      <section className="pasos">
        <h2>Cómo pedir tu exportación</h2>
        <ol>
          <li>
            Entra en{' '}
            <a href="https://www.garmin.com/account/datamanagement/" target="_blank" rel="noopener noreferrer">
              la gestión de datos de tu cuenta de Garmin
            </a>{' '}
            e inicia sesión.
          </li>
          <li>Elige «Exportar tus datos» y confirma la solicitud.</li>
          <li>Espera el correo con el enlace de descarga. Puede tardar varios días.</li>
          <li>Descarga el ZIP y arrástralo aquí tal cual, sin descomprimir.</li>
        </ol>
      </section>
    </div>
  );
}
