import { BlobReader, configure, TextWriter, ZipReader, type FileEntry } from '@zip.js/zip.js';
import { extraeActividades, reuneActividades } from './actividades';
import type { DetalleFit } from './fit';
import { IndiceFit } from './indiceFit';
import { esRegistro, texto, type Registro } from './lectura';
import type { Datos, Progreso } from './modelo';
import { AcumuladorSalud } from './salud';

// Ya se ejecuta dentro de un worker propio.
configure({ useWebWorkers: false });

/** Error con un mensaje pensado para mostrarse tal cual. */
export class ErrorImportacion extends Error {}

type Clase = 'actividades' | 'resumenes' | 'sueno' | 'nocturnas' | 'perfil';

const PATRONES: [RegExp, Clase][] = [
  [/summarizedActivities[^/]*\.json$/i, 'actividades'],
  [/(^|\/)UDSFile[^/]*\.json$/i, 'resumenes'],
  [/sleepData[^/]*\.json$/i, 'sueno'],
  [/healthStatusData[^/]*\.json$/i, 'nocturnas'],
  [/(^|\/)user_profile\.json$/i, 'perfil'],
];

const MENSAJES: Record<Clase, string> = {
  actividades: 'Leyendo actividades',
  resumenes: 'Leyendo el resumen diario',
  sueno: 'Leyendo el sueño',
  nocturnas: 'Leyendo las métricas nocturnas',
  perfil: 'Leyendo el perfil',
};

export function leeSexo(json: unknown): Datos['sexo'] {
  const valor = esRegistro(json) ? texto(json.gender)?.toUpperCase() : null;
  return valor === 'MALE' ? 'hombre' : valor === 'FEMALE' ? 'mujer' : null;
}

/** Límite por fichero JSON, para que un ZIP manipulado no agote la memoria. */
const MAXIMO_JSON = 300 * 1024 * 1024;

export function clasificaFichero(ruta: string): Clase | null {
  return PATRONES.find(([patron]) => patron.test(ruta))?.[1] ?? null;
}

/** ZIP abierto. Solo se descomprime lo que se pide; el resto se queda en el Blob. */
export class Exportacion {
  private indice: Promise<IndiceFit> | null = null;

  private constructor(readonly entradas: ReadonlyMap<string, FileEntry>) {}

  static async abre(zip: Blob): Promise<Exportacion> {
    try {
      const entradas = new Map<string, FileEntry>();
      for (const e of await new ZipReader(new BlobReader(zip)).getEntries()) {
        if (!e.directory && !/(^|\/)(__MACOSX|\._)/.test(e.filename)) entradas.set(e.filename, e);
      }
      return new Exportacion(entradas);
    } catch {
      throw new ErrorImportacion('No se puede abrir el fichero. Comprueba que es un ZIP y que se descargó entero.');
    }
  }

  async leeJson(ruta: string, alAvanzar?: (bytes: number) => void): Promise<unknown> {
    const entrada = this.entradas.get(ruta);
    if (!entrada) throw new ErrorImportacion('El fichero no está en el ZIP.');
    if (entrada.uncompressedSize > MAXIMO_JSON) throw new ErrorImportacion('El fichero es demasiado grande.');
    const contenido = await entrada.getData(new TextWriter(), {
      onprogress: (bytes) => {
        alAvanzar?.(bytes);
        return undefined;
      },
    });
    return JSON.parse(contenido.replace(/^\uFEFF/, '')) as unknown;
  }

  /** Detalle del reloj para la actividad que empezó en ese instante UTC, o null si no está. */
  async leeFit(inicioUtc: number, alProgresar?: (p: Progreso) => void): Promise<DetalleFit | null> {
    this.indice ??= IndiceFit.crea(this.entradas.values(), alProgresar);
    try {
      return await (await this.indice).busca(inicioUtc);
    } catch {
      this.indice = null;
      throw new ErrorImportacion('No se ha podido leer el registro del reloj.');
    }
  }

  async importa(alProgresar: (p: Progreso) => void = () => undefined): Promise<Datos> {
    const ficheros = [...this.entradas.values()]
      .filter((e) => /\.json$/i.test(e.filename))
      .map((e) => ({ ruta: e.filename, bytes: e.uncompressedSize, clase: clasificaFichero(e.filename) }))
      .sort((a, b) => a.ruta.localeCompare(b.ruta));
    const conocidos = ficheros.flatMap((f) => (f.clase ? [{ ...f, clase: f.clase }] : []));
    if (conocidos.length === 0) {
      throw new ErrorImportacion('Este ZIP no contiene datos de Garmin Connect que el panel pueda leer.');
    }

    const total = conocidos.reduce((suma, f) => suma + f.bytes, 0) || 1;
    const crudas: Registro[] = [];
    const salud = new AcumuladorSalud();
    const avisos: string[] = [];
    let leidos = 0;
    let sexo: Datos['sexo'] = null;

    for (const { ruta, bytes, clase } of conocidos) {
      const avanza = (parcial: number) => {
        alProgresar({ fraccion: Math.min(1, (leidos + parcial) / total), mensaje: MENSAJES[clase] });
      };
      avanza(0);
      try {
        const json = await this.leeJson(ruta, (p) => {
          avanza(Math.min(p, bytes));
        });
        if (clase === 'actividades') for (const r of extraeActividades(json)) crudas.push(r);
        else if (clase === 'resumenes') salud.agregaResumenes(json);
        else if (clase === 'sueno') salud.agregaSueno(json);
        else if (clase === 'nocturnas') salud.agregaNocturnas(json);
        else sexo = leeSexo(json);
      } catch {
        avisos.push(`No se ha podido leer ${ruta.split('/').at(-1) ?? ruta}.`);
      }
      leidos += bytes;
    }
    alProgresar({ fraccion: 1, mensaje: 'Preparando el panel' });

    const { actividades, avisos: deActividades } = reuneActividades(crudas);
    const dias = salud.resultado();
    if (actividades.length === 0 && dias.length === 0) {
      throw new ErrorImportacion('El ZIP se ha leído, pero no contiene actividades ni datos de salud.');
    }
    return {
      sexo,
      actividades,
      dias,
      ficheros: ficheros.map(({ ruta, bytes, clase }) => ({ ruta, bytes, interpretado: clase !== null })),
      avisos: [...avisos, ...deActividades],
    };
  }
}
