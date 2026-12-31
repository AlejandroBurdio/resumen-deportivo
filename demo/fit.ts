import { Encoder, Profile } from '@garmin/fitsdk';
import { utcALocal } from './calendario.ts';
import { LIMITES_ZONAS, type Sesion } from './simulacion.ts';

type Mensaje = Record<string, unknown>;

/** Origen de tiempos de FIT: 1989-12-31T00:00:00Z. */
const EPOCA_FIT = Date.UTC(1989, 11, 31);
const semicirculos = (grados: number) => Math.round((grados * 2 ** 31) / 180);

/** El FIT omite los campos sin dato, igual que el reloj. */
function sinNulos(mensaje: Mensaje): Mensaje {
  return Object.fromEntries(Object.entries(mensaje).filter(([, v]) => v !== null && v !== undefined));
}

function creaFichero(tipo: string, inicio: number, numero: number) {
  const encoder = new Encoder();
  const escribe = (num: number | undefined, mensaje: Mensaje) => {
    if (num === undefined) throw new Error('Mensaje FIT desconocido');
    encoder.onMesg(num, sinNulos(mensaje));
  };
  escribe(Profile.MesgNum.FILE_ID, {
    type: tipo,
    manufacturer: 'development',
    product: 1,
    serialNumber: 1000 + numero,
    timeCreated: new Date(inicio),
  });
  return { encoder, escribe };
}

export function fitDeActividad(sesion: Sesion, numero: number): Uint8Array<ArrayBuffer> {
  const { inicio, deporte } = sesion.entreno;
  const { sport, subSport } = deporte.fit;
  const { encoder, escribe } = creaFichero('activity', inicio, numero);
  const fecha = (t: number) => new Date(inicio + t * 1000);
  const fin = fecha(sesion.transcurrido);
  const evento = (t: number, eventType: string) => {
    escribe(Profile.MesgNum.EVENT, { timestamp: fecha(t), event: 'timer', eventType });
  };

  evento(0, 'start');
  let pausaPendiente = sesion.pausa;
  for (const m of sesion.muestras) {
    if (pausaPendiente && m.t > pausaPendiente.inicio) {
      evento(pausaPendiente.inicio, 'stopAll');
      evento(pausaPendiente.inicio + pausaPendiente.segundos, 'start');
      pausaPendiente = null;
    }
    escribe(Profile.MesgNum.RECORD, {
      timestamp: fecha(m.t),
      positionLat: m.lat === null ? null : semicirculos(m.lat),
      positionLong: m.lon === null ? null : semicirculos(m.lon),
      distance: m.distancia,
      enhancedSpeed: m.velocidad,
      enhancedAltitude: m.altitud,
      heartRate: m.pulso,
      // FIT cuenta zancadas (un solo pie), no pasos.
      cadence: m.cadencia === null ? null : m.cadencia / 2,
    });
  }
  evento(sesion.transcurrido, 'stopAll');

  sesion.vueltas.forEach((v, i) => {
    escribe(Profile.MesgNum.LAP, {
      messageIndex: i,
      timestamp: fecha(v.fin),
      startTime: fecha(v.inicio),
      event: 'lap',
      eventType: 'stop',
      lapTrigger: i === sesion.vueltas.length - 1 ? 'sessionEnd' : 'distance',
      totalElapsedTime: v.fin - v.inicio,
      totalTimerTime: v.duracion,
      totalDistance: v.distancia,
      enhancedAvgSpeed: v.distancia === null || v.duracion === 0 ? null : v.distancia / v.duracion,
      avgHeartRate: v.pulsoMedio,
      maxHeartRate: v.pulsoMaximo,
      sport,
      subSport,
    });
  });

  if (sesion.zonas) {
    escribe(Profile.MesgNum.TIME_IN_ZONE, {
      timestamp: fin,
      referenceMesg: 'session',
      referenceIndex: 0,
      timeInHrZone: sesion.zonas,
      hrZoneHighBoundary: [...LIMITES_ZONAS],
    });
  }
  escribe(Profile.MesgNum.SESSION, {
    messageIndex: 0,
    timestamp: fin,
    startTime: fecha(0),
    event: 'session',
    eventType: 'stop',
    trigger: 'activityEnd',
    sport,
    subSport,
    totalElapsedTime: sesion.transcurrido,
    totalTimerTime: sesion.duracion,
    totalDistance: sesion.distancia,
    totalCalories: sesion.kcal,
    enhancedAvgSpeed: sesion.velocidadMedia,
    enhancedMaxSpeed: sesion.velocidadMaxima,
    totalAscent: sesion.subida === null ? null : Math.round(sesion.subida),
    totalDescent: sesion.bajada === null ? null : Math.round(sesion.bajada),
    avgHeartRate: sesion.pulsoMedio,
    maxHeartRate: sesion.pulsoMaximo,
    avgCadence: sesion.cadenciaMedia === null ? null : Math.round(sesion.cadenciaMedia / 2),
    firstLapIndex: 0,
    numLaps: sesion.vueltas.length,
  });
  escribe(Profile.MesgNum.ACTIVITY, {
    timestamp: fin,
    localTimestamp: (utcALocal(fin.getTime()) - EPOCA_FIT) / 1000,
    totalTimerTime: sesion.duracion,
    numSessions: 1,
    type: 'manual',
    event: 'activity',
    eventType: 'stop',
  });
  return new Uint8Array(encoder.close());
}

/** Fichero de seguimiento diario: la exportación los mezcla con los de actividad. */
export function fitDeSeguimiento(inicio: number, numero: number): Uint8Array<ArrayBuffer> {
  const { encoder, escribe } = creaFichero('monitoringB', inicio, numero);
  for (let minuto = 0; minuto < 120; minuto += 15) {
    escribe(Profile.MesgNum.MONITORING, {
      timestamp: new Date(inicio + minuto * 60_000),
      heartRate: 58 + (minuto % 7),
    });
  }
  return new Uint8Array(encoder.close());
}
