import { redondea } from './azar.ts';
import { utcALocal } from './calendario.ts';
import { ejerciciosDe } from './ejercicios.ts';
import type { Sesion } from './simulacion.ts';

/*
 * Unidades de summarizedActivities, no documentadas por Garmin:
 * distancias en cm, tiempos en ms, velocidad en m/s ÷ 10 y energía en kJ.
 */
const cm = (m: number | null) => (m === null ? undefined : redondea(m * 100, 1));
const ms = (s: number) => s * 1000;
const decimasDeVelocidad = (v: number | null) => (v === null ? undefined : redondea(v / 10, 6));
const kJ = (kcal: number) => redondea(kcal * 4.19, 2);

/** Registro de `summarizedActivitiesExport`. Los campos sin dato no aparecen. */
export function resumeActividad(sesion: Sesion, activityId: number, userProfileId: number) {
  const { entreno, muestras } = sesion;
  const primera = muestras[0];
  const ultima = muestras.at(-1);
  return {
    activityId,
    name: entreno.nombre,
    activityType: entreno.deporte.tipo,
    sportType: entreno.deporte.grupo,
    userProfileId,
    eventTypeId: 9,
    rule: 'private',
    beginTimestamp: entreno.inicio,
    startTimeGmt: entreno.inicio,
    // Hora local escrita como si fuera UTC.
    startTimeLocal: utcALocal(entreno.inicio),
    duration: ms(sesion.duracion),
    movingDuration: ms(sesion.movimiento),
    elapsedDuration: ms(sesion.transcurrido),
    distance: cm(sesion.distancia),
    elevationGain: cm(sesion.subida),
    elevationLoss: cm(sesion.bajada),
    avgSpeed: decimasDeVelocidad(sesion.velocidadMedia),
    maxSpeed: decimasDeVelocidad(sesion.velocidadMaxima),
    avgHr: sesion.pulsoMedio ?? undefined,
    maxHr: sesion.pulsoMaximo ?? undefined,
    ...Object.fromEntries((sesion.zonas ?? []).map((s, i) => [`hrTimeInZone_${i.toString()}`, ms(s)])),
    calories: kJ(sesion.kcal),
    avgRunCadence: sesion.cadenciaMedia === null ? undefined : sesion.cadenciaMedia / 2,
    maxRunCadence: sesion.cadenciaMaxima === null ? undefined : sesion.cadenciaMaxima / 2,
    avgDoubleCadence: sesion.cadenciaMedia ?? undefined,
    maxDoubleCadence: sesion.cadenciaMaxima ?? undefined,
    steps: sesion.pasos ?? undefined,
    startLatitude: primera?.lat ?? undefined,
    startLongitude: primera?.lon ?? undefined,
    endLatitude: ultima?.lat ?? undefined,
    endLongitude: ultima?.lon ?? undefined,
    lapCount: sesion.vueltas.length,
    manufacturer: entreno.conFit ? 'GARMIN' : undefined,
    favorite: false,
    pr: false,
    purposeful: true,
    autoCalcCalories: false,
    elevationCorrected: false,
    atpActivity: false,
    parent: false,
    ...ejerciciosDe(sesion),
  };
}
