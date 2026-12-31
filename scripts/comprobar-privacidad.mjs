// Falla si git sigue o tiene preparado algún fichero que pueda contener datos personales.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const PROHIBIDOS = [
  /\.zip$/i,
  /\.fit$/i,
  /(^|\/)DI_CONNECT\//i,
  /(^|\/)datos-privados\//i,
  /(^|\/)\.env[^/]*$/i,
];

/** @param {readonly string[]} rutas */
export function rutasProhibidas(rutas) {
  return rutas.filter((ruta) => PROHIBIDOS.some((patron) => patron.test(ruta)));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rutas = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
  const malas = rutasProhibidas(rutas);
  if (malas.length > 0) {
    console.error(`Ficheros que no deben subirse:\n${malas.join('\n')}`);
    process.exit(1);
  }
  console.log(`Privacidad correcta: ${rutas.length} ficheros revisados.`);
}
