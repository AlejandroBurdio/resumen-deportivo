import { Decoder, Stream } from '@garmin/fitsdk';
import { numero, registros, type Registro } from './lectura';

/** Series alineadas: la posición i de cada una es el mismo instante. */
export interface Muestras {
  /** Segundos desde el inicio, pausas incluidas. */
  t: number[];
  distancia: (number | null)[];
  velocidad: (number | null)[];
  altitud: (number | null)[];
  pulso: (number | null)[];
  lat: (number | null)[];
  lon: (number | null)[];
}

export interface Vuelta {
  duracion: number | null;
  distancia: number | null;
  velocidad: number | null;
  pulsoMedio: number | null;
  pulsoMaximo: number | null;
  subida: number | null;
}

export interface DetalleFit {
  inicio: number;
  muestras: Muestras;
  vueltas: Vuelta[];
  zonas: { segundos: number[]; limites: number[] | null } | null;
}

export interface CabeceraFit {
  esActividad: boolean;
  /** Fecha de creación en ms UTC. */
  creado: number | null;
}

const EPOCA_FIT = Date.UTC(1989, 11, 31);

/**
 * Lee solo el mensaje file_id, que abre todo fichero FIT. Basta con los primeros
 * bytes, así que sirve para clasificar miles de ficheros sin decodificarlos.
 */
export function leeCabecera(bytes: Uint8Array): CabeceraFit | null {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    if (String.fromCharCode(...bytes.subarray(8, 12)) !== '.FIT') return null;
    let i = v.getUint8(0);
    // Mensaje de definición de file_id (número global 0).
    const cabecera = v.getUint8(i);
    if ((cabecera & 0xc0) !== 0x40) return null;
    const pequeno = v.getUint8(i + 2) === 0;
    if (v.getUint16(i + 3, pequeno) !== 0) return null;
    const campos = Array.from({ length: v.getUint8(i + 5) }, (_, n) => ({
      numero: v.getUint8(i + 6 + n * 3),
      bytes: v.getUint8(i + 7 + n * 3),
    }));
    i += 6 + campos.length * 3;
    if (cabecera & 0x20) i += 1 + v.getUint8(i) * 3;
    // Mensaje de datos.
    if (v.getUint8(i) & 0xc0) return null;
    i++;
    let tipo: number | null = null;
    let creado: number | null = null;
    for (const campo of campos) {
      if (campo.numero === 0) tipo = v.getUint8(i);
      if (campo.numero === 4 && campo.bytes === 4) {
        const s = v.getUint32(i, pequeno);
        creado = s === 0xffffffff ? null : EPOCA_FIT + s * 1000;
      }
      i += campo.bytes;
    }
    return { esActividad: tipo === 4, creado };
  } catch {
    // Fichero cortado.
    return null;
  }
}

const instante = (valor: unknown) => (valor instanceof Date ? valor.getTime() : null);
const grados = (valor: unknown) => {
  const n = numero(valor);
  return n === null ? null : (n * 180) / 2 ** 31;
};
const listaNumeros = (valor: unknown): number[] | null => {
  if (!Array.isArray(valor)) return null;
  const numeros = valor.map((v) => numero(v) ?? 0);
  return numeros.some((n) => n > 0) ? numeros : null;
};

function leeZonas(mensajes: Registro, sesion: Registro | undefined): DetalleFit['zonas'] {
  const deSesion = registros(mensajes.timeInZoneMesgs).find(
    (m) => m.referenceMesg === 'session' || m.referenceMesg === 18,
  );
  const segundos = listaNumeros(deSesion?.timeInHrZone) ?? listaNumeros(sesion?.timeInHrZone);
  return segundos && { segundos, limites: listaNumeros(deSesion?.hrZoneHighBoundary) };
}

/** Decodifica un FIT de actividad. Devuelve null si no lo es o no se puede leer. */
export function decodificaFit(bytes: Uint8Array): DetalleFit | null {
  const decoder = new Decoder(Stream.fromByteArray(Array.from(bytes)));
  if (!decoder.isFIT()) return null;
  const mensajes = decoder.read().messages as unknown as Registro;
  if (registros(mensajes.fileIdMesgs)[0]?.type !== 'activity') return null;

  const records = registros(mensajes.recordMesgs)
    .map((r) => ({ r, t: instante(r.timestamp) }))
    .filter((x): x is { r: Registro; t: number } => x.t !== null)
    .sort((a, b) => a.t - b.t);
  const sesion = registros(mensajes.sessionMesgs)[0];
  const inicio = instante(sesion?.startTime) ?? records[0]?.t ?? null;
  if (inicio === null) return null;

  const serie = (lee: (r: Registro) => number | null) => records.map(({ r }) => lee(r));
  return {
    inicio,
    muestras: {
      t: records.map(({ t }) => (t - inicio) / 1000),
      distancia: serie((r) => numero(r.distance)),
      velocidad: serie((r) => numero(r.enhancedSpeed) ?? numero(r.speed)),
      altitud: serie((r) => numero(r.enhancedAltitude) ?? numero(r.altitude)),
      pulso: serie((r) => numero(r.heartRate)),
      lat: serie((r) => grados(r.positionLat)),
      lon: serie((r) => grados(r.positionLong)),
    },
    vueltas: registros(mensajes.lapMesgs).map((l) => ({
      duracion: numero(l.totalTimerTime),
      distancia: numero(l.totalDistance),
      velocidad: numero(l.enhancedAvgSpeed) ?? numero(l.avgSpeed),
      pulsoMedio: numero(l.avgHeartRate),
      pulsoMaximo: numero(l.maxHeartRate),
      subida: numero(l.totalAscent),
    })),
    zonas: leeZonas(mensajes, sesion),
  };
}
