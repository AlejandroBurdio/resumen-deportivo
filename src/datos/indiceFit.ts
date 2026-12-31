import { BlobReader, BlobWriter, Uint8ArrayWriter, ZipReader, type FileEntry } from '@zip.js/zip.js';
import { decodificaFit, leeCabecera, type DetalleFit } from './fit';
import type { Progreso } from './modelo';

interface FitDeActividad {
  entrada: FileEntry;
  creado: number;
}

const MINUTO = 60_000;
/** Margen entre la creación del FIT y el inicio de la actividad para considerarlo candidato. */
const MARGEN_CANDIDATO = 15 * MINUTO;
/** Margen entre el inicio de la sesión y el de la actividad para darlos por la misma. */
const MARGEN_INICIO = MINUTO;
const MAXIMO_FIT = 60 * 1024 * 1024;
const BYTES_CABECERA = 512;

/** Descomprime solo el principio de un fichero. */
async function primerosBytes(entrada: FileEntry): Promise<Uint8Array> {
  const trozos: Uint8Array[] = [];
  let total = 0;
  const destino = new WritableStream<Uint8Array>({
    write(trozo) {
      trozos.push(trozo.slice(0, BYTES_CABECERA));
      total += trozo.length;
      if (total >= BYTES_CABECERA) throw new Error('suficiente');
    },
  });
  try {
    await entrada.getData(destino);
  } catch {
    // Se interrumpe a propósito; si el fichero estaba dañado, la cabecera no será válida.
  }
  const salida = new Uint8Array(trozos.reduce((s, t) => s + t.length, 0));
  let i = 0;
  for (const t of trozos) {
    salida.set(t, i);
    i += t.length;
  }
  return salida;
}

/**
 * Localiza los FIT de actividad dentro de los ZIP anidados. Se construye la
 * primera vez que se abre una ficha y solo lee la cabecera de cada fichero.
 */
export class IndiceFit {
  private constructor(private readonly fits: readonly FitDeActividad[]) {}

  static async crea(
    entradas: Iterable<FileEntry>,
    alProgresar: (p: Progreso) => void = () => undefined,
  ): Promise<IndiceFit> {
    const candidatos: FileEntry[] = [];
    const lista = [...entradas];
    for (const e of lista.filter((e) => /UploadedFiles[^/]*\.zip$/i.test(e.filename))) {
      alProgresar({ fraccion: 0, mensaje: 'Abriendo los registros del reloj' });
      try {
        const zip = await e.getData(new BlobWriter());
        for (const f of await new ZipReader(new BlobReader(zip)).getEntries()) if (!f.directory) candidatos.push(f);
      } catch {
        // Un ZIP anidado dañado no impide usar los demás.
      }
    }
    const deFit = [...lista, ...candidatos].filter((e) => /\.fit$/i.test(e.filename));

    const fits: FitDeActividad[] = [];
    for (const [i, entrada] of deFit.entries()) {
      if (i % 20 === 0) alProgresar({ fraccion: i / deFit.length, mensaje: 'Buscando el registro del reloj' });
      const cabecera = leeCabecera(await primerosBytes(entrada));
      if (cabecera?.esActividad && cabecera.creado !== null) fits.push({ entrada, creado: cabecera.creado });
    }
    return new IndiceFit(fits);
  }

  get total(): number {
    return this.fits.length;
  }

  /** FIT de la actividad que empezó en ese instante, o null si no está en el ZIP. */
  async busca(inicioUtc: number): Promise<DetalleFit | null> {
    const cercanos = this.fits
      .map((f) => ({ ...f, distancia: Math.abs(f.creado - inicioUtc) }))
      .filter((f) => f.distancia <= MARGEN_CANDIDATO && f.entrada.uncompressedSize <= MAXIMO_FIT)
      .sort((a, b) => a.distancia - b.distancia);
    for (const { entrada } of cercanos) {
      try {
        const detalle = decodificaFit(await entrada.getData(new Uint8ArrayWriter()));
        if (detalle && Math.abs(detalle.inicio - inicioUtc) <= MARGEN_INICIO) return detalle;
      } catch {
        // Fichero dañado: se prueba el siguiente.
      }
    }
    return null;
  }
}
