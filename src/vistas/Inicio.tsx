import { useEffect, useState } from 'react';
import type { Progreso } from '../datos/modelo';
import { num } from '../formato';
import { Adorno } from '../ui/Adorno';

export type Carga = { fase: 'espera' } | { fase: 'leyendo'; progreso: Progreso } | { fase: 'error'; mensaje: string };

interface Props {
  carga: Carga;
  alElegir: (fichero: File) => void;
  alVerDemo: () => void;
  alCancelar: () => void;
}

export function Inicio({ carga, alElegir, alVerDemo, alCancelar }: Props) {
  const [encima, setEncima] = useState(false);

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
      <section className="portada">
        <h1>Tu año, en una esfera</h1>
        <p className="entrada">
          Arrastra la exportación de Garmin Connect, explora tus entrenos, tu salud y tus récords, y llévate un vídeo de
          tu año. El ZIP se lee en este navegador: no se sube a ningún sitio.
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
      </section>

      <section className="pasos">
        <Adorno />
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
