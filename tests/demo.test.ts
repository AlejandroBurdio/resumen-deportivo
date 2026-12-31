import { Decoder, Stream } from '@garmin/fitsdk';
import { configure, TextWriter, Uint8ArrayReader, Uint8ArrayWriter, ZipReader } from '@zip.js/zip.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { generaExportacion } from '../demo/exportacion';
import { planificaAnio } from '../demo/plan';

interface Actividad {
  activityId: number;
  name: string;
  activityType: string;
  beginTimestamp: number;
  startTimeLocal: number;
  duration: number;
  elapsedDuration: number;
  distance?: number;
  avgSpeed?: number;
  avgHr?: number;
  calories: number;
  lapCount: number;
}
interface Sueno {
  sleepStartTimestampGMT: string;
  sleepEndTimestampGMT: string;
  calendarDate: string;
  deepSleepSeconds: number;
  lightSleepSeconds: number;
  remSleepSeconds?: number;
  awakeSleepSeconds: number;
}
interface Diario {
  calendarDate: string;
  totalSteps?: number;
  restingHeartRate?: number;
  allDayStress?: { aggregatorList: { type: string; averageStressLevel: number }[] };
}

async function entradas(zip: Uint8Array<ArrayBuffer>) {
  const lista = await new ZipReader(new Uint8ArrayReader(zip)).getEntries();
  return lista.filter((e) => !e.directory);
}

let zip: Uint8Array<ArrayBuffer>;
let rutas: string[];
const textos = new Map<string, string>();
const fits: { nombre: string; datos: Uint8Array }[] = [];

function lee<T>(patron: RegExp): T[] {
  return rutas.filter((r) => patron.test(r)).flatMap((r) => JSON.parse(textos.get(r) ?? '[]') as T[]);
}
const actividades = () =>
  lee<{ summarizedActivitiesExport: Actividad[] }>(/summarizedActivities/).flatMap(
    (f) => f.summarizedActivitiesExport,
  );

beforeAll(async () => {
  configure({ useWebWorkers: false });
  zip = await generaExportacion();
  const lista = await entradas(zip);
  rutas = lista.map((e) => e.filename);
  for (const e of lista) {
    if (e.filename.endsWith('.json')) {
      textos.set(e.filename, await e.getData(new TextWriter()));
    } else {
      for (const f of await entradas(await e.getData(new Uint8ArrayWriter()))) {
        fits.push({ nombre: f.filename, datos: await f.getData(new Uint8ArrayWriter()) });
      }
    }
  }
}, 60_000);

describe('exportación de ejemplo', () => {
  it('es determinista', async () => {
    expect(Buffer.compare(await generaExportacion(), zip)).toBe(0);
    const resumen = (semilla: number) => planificaAnio(2026, semilla).map((e) => [e.inicio, e.nombre]);
    expect(resumen(1)).not.toEqual(resumen(2));
  }, 60_000);

  it('contiene todos los tipos de fichero de Garmin', () => {
    expect(rutas.every((r) => r.startsWith('DI_CONNECT/'))).toBe(true);
    for (const patron of [
      /summarizedActivities\.json$/,
      /\/UDSFile_[^/]*\.json$/,
      /sleepData\.json$/,
      /healthStatusData\.json$/,
      /\/UploadedFiles[^/]*\.zip$/,
      /user_profile\.json$/,
    ]) {
      expect(rutas.some((r) => patron.test(r)), patron.source).toBe(true);
    }
  });

  it('usa las unidades de Garmin: distance / duration cuadra con avgSpeed', () => {
    const conDistancia = actividades().filter((a) => a.distance !== undefined);
    expect(conDistancia.length).toBeGreaterThan(100);
    for (const a of conDistancia) {
      const metrosPorSegundo = (a.distance ?? 0) / 100 / (a.duration / 1000);
      expect((a.avgSpeed ?? 0) * 10).toBeCloseTo(metrosPorSegundo, 3);
    }
  });

  it('incluye una actividad duplicada y otra que cambia de año entre UTC y hora local', () => {
    const lista = actividades();
    expect(lista.length - new Set(lista.map((a) => a.activityId)).size).toBe(1);
    const primera = lista[0];
    expect(new Date(primera?.beginTimestamp ?? 0).getUTCFullYear()).toBe(2025);
    expect(new Date(primera?.startTimeLocal ?? 0).toISOString()).toBe('2026-01-01T00:20:00.000Z');
  });

  it('omite los datos que faltan en vez de ponerlos a cero o null', () => {
    const lista = actividades();
    const fuerza = lista.filter((a) => a.activityType === 'strength_training');
    expect(fuerza.length).toBeGreaterThan(0);
    expect(fuerza.every((a) => !('distance' in a) && !('avgSpeed' in a))).toBe(true);
    expect(lista.some((a) => !('avgHr' in a))).toBe(true);
    expect([...textos.values()].some((t) => t.includes(':null'))).toBe(false);
  });

  it('cubre todo el año de salud, con huecos', () => {
    const dias = lee<Diario>(/UDSFile_/);
    expect(new Set(dias.map((d) => d.calendarDate)).size).toBe(365);
    expect(dias.every((d) => d.calendarDate.startsWith('2026-'))).toBe(true);
    const sinReloj = dias.filter((d) => d.restingHeartRate === undefined);
    expect(sinReloj.length).toBeGreaterThan(0);
    expect(sinReloj.every((d) => d.totalSteps === undefined && d.allDayStress === undefined)).toBe(true);
    const total = dias.find((d) => d.allDayStress)?.allDayStress?.aggregatorList;
    expect(total?.map((t) => t.type)).toContain('TOTAL');
  });

  it('las fases del sueño suman la noche completa', () => {
    const noches = lee<Sueno>(/sleepData/);
    expect(noches.length).toBeGreaterThan(300);
    expect(noches.length).toBeLessThan(365);
    for (const n of noches) {
      const fases =
        n.deepSleepSeconds + n.lightSleepSeconds + (n.remSleepSeconds ?? 0) + n.awakeSleepSeconds;
      const noche = Date.parse(`${n.sleepEndTimestampGMT}Z`) - Date.parse(`${n.sleepStartTimestampGMT}Z`);
      expect(fases * 1000).toBe(noche);
    }
  });

  it('los FIT son válidos y cuadran con su actividad por hora de inicio', () => {
    const porInicio = new Map(actividades().map((a) => [a.beginTimestamp, a]));
    let deActividad = 0;
    let deSeguimiento = 0;
    for (const { nombre, datos } of fits) {
      const decoder = new Decoder(Stream.fromByteArray(Array.from(datos)));
      expect(decoder.checkIntegrity(), nombre).toBe(true);
      const { messages, errors } = decoder.read();
      expect(errors).toEqual([]);
      if (messages.fileIdMesgs?.[0]?.type !== 'activity') {
        deSeguimiento++;
        continue;
      }
      deActividad++;
      const sesion = messages.sessionMesgs?.[0];
      const actividad = porInicio.get((sesion?.startTime as Date).getTime());
      expect(actividad, nombre).toBeDefined();
      expect(sesion?.totalTimerTime).toBe((actividad?.duration ?? 0) / 1000);
      expect(sesion?.totalElapsedTime).toBe((actividad?.elapsedDuration ?? 0) / 1000);
      expect(sesion?.avgHeartRate).toBe(actividad?.avgHr);
      expect(messages.lapMesgs).toHaveLength(actividad?.lapCount ?? -1);
      const crono = messages.lapMesgs?.reduce((s, l) => s + (l.totalTimerTime ?? 0), 0);
      expect(crono).toBeCloseTo(sesion?.totalTimerTime ?? 0, 3);
      if (actividad?.distance === undefined) {
        expect(sesion?.totalDistance).toBeUndefined();
      } else {
        expect(sesion?.totalDistance).toBeCloseTo(actividad.distance / 100, 1);
      }
    }
    expect(deSeguimiento).toBeGreaterThan(0);
    // Alguna actividad se queda sin FIT, como las introducidas a mano.
    expect(deActividad).toBeGreaterThan(150);
    expect(deActividad).toBeLessThan(porInicio.size);
  }, 60_000);
});
