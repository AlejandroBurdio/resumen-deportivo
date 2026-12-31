import type { Plugin } from 'vite';
import { generaExportacion } from './exportacion.ts';

export const FICHERO_DEMO = 'demo.zip';

/** Genera la exportación de ejemplo al compilar: el repositorio no contiene ningún ZIP. */
export function pluginDemo(): Plugin {
  let base = '/';
  return {
    name: 'demo',
    configResolved(config) {
      base = config.base;
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: FICHERO_DEMO, source: await generaExportacion() });
    },
    configureServer(servidor) {
      let zip: ReturnType<typeof generaExportacion> | undefined;
      servidor.middlewares.use(`${base}${FICHERO_DEMO}`, (_peticion, respuesta, siguiente) => {
        zip ??= generaExportacion();
        zip.then((datos) => {
          respuesta.setHeader('Content-Type', 'application/zip');
          respuesta.end(datos);
        }, siguiente);
      });
    },
  };
}
