import { configure, TextReader, Uint8ArrayReader, Uint8ArrayWriter, ZipWriter } from '@zip.js/zip.js';
import { Azar } from './azar.ts';
import { DIA, fechaCorta } from './calendario.ts';
import { fitDeActividad, fitDeSeguimiento } from './fit.ts';
import { planificaAnio } from './plan.ts';
import { resumeActividad } from './resumenActividades.ts';
import { generaSalud } from './salud.ts';
import { simula } from './simulacion.ts';

export const ANIO_DEMO = 2026;
export const SEMILLA_DEMO = 20260101;

const USUARIO = 1000001;
const CUENTA = 'demo@example.invalid';

type Contenido = string | Uint8Array<ArrayBuffer>;
export type Ficheros = Map<string, Contenido>;

function trocea<T>(lista: readonly T[], tamano: number): T[][] {
  const trozos: T[][] = [];
  for (let i = 0; i < lista.length; i += tamano) trozos.push(lista.slice(i, i + tamano));
  return trozos;
}

async function comprime(ficheros: Ficheros, comprimir = true): Promise<Uint8Array<ArrayBuffer>> {
  configure({ useWebWorkers: false });
  // Fecha fija y sin marcas extendidas: el resultado no depende del momento ni de la zona horaria.
  const zip = new ZipWriter(new Uint8ArrayWriter(), {
    lastModDate: new Date(ANIO_DEMO + 1, 0, 1, 12),
    extendedTimestamp: false,
    level: comprimir ? 9 : 0,
  });
  for (const [ruta, contenido] of ficheros) {
    await zip.add(ruta, typeof contenido === 'string' ? new TextReader(contenido) : new Uint8ArrayReader(contenido));
  }
  return new Uint8Array(await zip.close());
}

/** Crea una exportación inventada con la misma estructura que la descargada de Garmin Connect. */
export async function generaExportacion(anio = ANIO_DEMO, semilla = SEMILLA_DEMO): Promise<Uint8Array<ArrayBuffer>> {
  const sesiones = planificaAnio(anio, semilla).map(simula);
  const azar = new Azar(semilla, anio, 9999);
  const ficheros: Ficheros = new Map();
  const json = (ruta: string, datos: unknown) => ficheros.set(`DI_CONNECT/${ruta}`, JSON.stringify(datos));

  // Actividades: repartidas en dos ficheros que se solapan en una, como ocurre en exportaciones reales.
  let id = 20_000_000_000;
  const actividades = sesiones.map((s) => resumeActividad(s, (id += azar.entero(1_000, 90_000)), USUARIO));
  const corte = Math.floor(actividades.length / 2);
  [actividades.slice(0, corte), actividades.slice(corte - 1)].forEach((grupo, i) => {
    json(`DI-Connect-Fitness/${CUENTA}_${(i * 1000 + i).toString()}_summarizedActivities.json`, [
      { summarizedActivitiesExport: grupo },
    ]);
  });

  // Salud, en ficheros de 100 días.
  const salud = generaSalud(anio, semilla, USUARIO, sesiones);
  const enero = Date.UTC(anio, 0, 1);
  const tramo = (i: number) =>
    `${fechaCorta(enero + i * 100 * DIA)}_${fechaCorta(enero + (i * 100 + 99) * DIA)}`;
  trocea(salud.resumenes, 100).forEach((t, i) => json(`DI-Connect-Aggregator/UDSFile_${tramo(i)}.json`, t));
  trocea(salud.suenos, 100).forEach((t, i) =>
    json(`DI-Connect-Wellness/${tramo(i)}_${USUARIO.toString()}_sleepData.json`, t),
  );
  trocea(salud.nocturnas, 100).forEach((t, i) =>
    json(`DI-Connect-Wellness/${tramo(i)}_${USUARIO.toString()}_healthStatusData.json`, t),
  );

  // El perfil, sin sexo: en la demo salen los dos atletas. Lo demás no se interpreta.
  json('DI-Connect-User/user_profile.json', { userName: 'demo', displayName: 'Persona de ejemplo', locale: 'es' });
  json('DI-Connect-Fitness/demo_gear.json', [
    { gearDTOS: [{ gearPk: 1, customMakeModel: 'Zapatillas de ejemplo', gearTypeName: 'Shoes' }] },
  ]);

  // FIT originales. El número del fichero no coincide con activityId, igual que en una exportación real.
  let subida = 300_000_000_000;
  const fits: [string, Uint8Array<ArrayBuffer>][] = [];
  sesiones.forEach((sesion, i) => {
    const nombre = () => `${CUENTA}_${(subida += azar.entero(1_000, 90_000)).toString()}.fit`;
    if (sesion.entreno.conFit) fits.push([nombre(), fitDeActividad(sesion, i)]);
    if (i % 40 === 0) fits.push([nombre(), fitDeSeguimiento(sesion.entreno.inicio - DIA / 2, i)]);
  });
  const partes = trocea(fits, Math.ceil(fits.length / 2));
  for (const [i, parte] of partes.entries()) {
    ficheros.set(
      `DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles_0-_Part${(i + 1).toString()}.zip`,
      await comprime(new Map(parte)),
    );
  }

  return comprime(ficheros);
}
