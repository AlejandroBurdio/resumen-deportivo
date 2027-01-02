import { describe, expect, it } from 'vitest';
import { extraeActividades, normalizaActividad, reuneActividades } from './actividades';
import { clasifica } from './deportes';
import { clasificaFichero, leeSexo } from './exportacion';
import { AcumuladorSalud } from './salud';

const BASE = {
  activityId: 1,
  name: 'Rodaje',
  activityType: 'running',
  startTimeGmt: Date.UTC(2025, 11, 31, 23, 20),
  startTimeLocal: Date.UTC(2026, 0, 1, 0, 20),
  duration: 3_600_000,
  distance: 1_000_000,
  avgSpeed: 0.27778,
  calories: 4190,
  elevationGain: 0,
};

describe('actividades', () => {
  it('convierte unidades y agrupa por el día local', () => {
    expect(normalizaActividad(BASE)).toMatchObject({
      id: '1',
      deporte: 'carrera',
      dia: '2026-01-01',
      distancia: 10_000,
      duracion: 3600,
      subida: 0,
      velocidadCuadra: true,
    });
    expect(normalizaActividad(BASE)?.kcal).toBeCloseTo(1000);
  });

  it('deja en null lo que falta o no se midió', () => {
    const a = normalizaActividad({ activityId: 2, beginTimestamp: BASE.startTimeGmt, distance: 0, avgHr: 0, calories: 'x' });
    expect(a).toMatchObject({
      nombre: null,
      deporte: 'otros',
      distancia: null,
      duracion: null,
      pulsoMedio: null,
      kcal: null,
      subida: null,
      zonas: null,
      velocidadCuadra: null,
    });
  });

  it('elimina duplicadas, omite ilegibles y avisa', () => {
    const { actividades, avisos } = reuneActividades([
      BASE,
      { ...BASE, activityId: '1' },
      { name: 'sin id' },
      { ...BASE, activityId: 3, avgSpeed: 2.7778, startTimeLocal: undefined },
    ]);
    expect(actividades.map((a) => a.id).sort()).toEqual(['1', '3']);
    expect(avisos).toHaveLength(3);
    expect(avisos.join(' ')).toContain('1 de 2 actividades');
  });

  it('acepta varias envolturas y descarta lo desconocido', () => {
    expect(extraeActividades([{ summarizedActivitiesExport: [BASE, null, 5] }])).toHaveLength(1);
    expect(extraeActividades({ summarizedActivitiesExport: [BASE] })).toHaveLength(1);
    expect(extraeActividades([BASE])).toHaveLength(1);
    for (const raro of [null, 'x', 3, {}, [[]], [{ otra: 1 }]]) expect(extraeActividades(raro)).toEqual([]);
  });

  it('clasifica los deportes', () => {
    expect(['trail_running', 'treadmill_running', 'mountain_biking', 'open_water_swimming', 'kitesurfing', null].map(clasifica)).toEqual(
      ['trail', 'carrera', 'ciclismo', 'natacion', 'otros', 'otros'],
    );
  });
});

describe('salud', () => {
  it('une por día ficheros con distintos formatos de fecha', () => {
    const s = new AcumuladorSalud();
    s.agregaResumenes([
      {
        calendarDate: { date: 'Jan 2, 2026 12:00:00 AM' },
        totalSteps: 9000,
        restingHeartRate: 52,
        allDayStress: { aggregatorList: [{ type: 'AWAKE', averageStressLevel: 40 }, { type: 'TOTAL', averageStressLevel: 30 }] },
        bodyBattery: { bodyBatteryStatList: [{ bodyBatteryStatType: 'HIGHEST', statsValue: 90 }] },
      },
    ]);
    s.agregaSueno([{ calendarDate: '2026-01-02', deepSleepSeconds: 3600, lightSleepSeconds: 7200, sleepScores: { overallScore: 81 } }]);
    s.agregaNocturnas([{ calendarDate: '2026-01-02', metrics: [{ type: 'HR', value: 50 }, { type: 'HRV', value: 48 }] }]);
    expect(s.resultado()).toEqual([
      {
        dia: '2026-01-02',
        pasos: 9000,
        pulsoReposo: 52,
        kcal: null,
        estres: 30,
        bateriaMaxima: 90,
        bateriaMinima: null,
        hrv: 48,
        sueno: { profundo: 3600, ligero: 7200, rem: null, despierto: null, dormido: 10800, puntuacion: 81, acostado: null, levantado: null, despertares: null, estres: null, respiracion: null },
      },
    ]);
  });

  it('pasa las horas de sueño a la hora local de ese día, también al cambiar la hora', () => {
    const s = new AcumuladorSalud();
    const noche = (d: string, inicio: string, fin: string) => ({ calendarDate: d, deepSleepSeconds: 60, sleepStartTimestampGMT: inicio, sleepEndTimestampGMT: fin, awakeCount: 2 });
    s.agregaSueno([
      noche('2026-01-10', '2026-01-09T22:30:00.0', '2026-01-10T06:00:00.0'),
      noche('2026-03-29', '2026-03-28T23:15:00.0', '2026-03-29T06:00:00.0'),
      noche('2026-05-01', '2026-04-30T22:00:00.0', '2026-05-01T05:00:00.0'),
    ]);
    const dia = (d: string, gmt: string, finGmt: string, fin: string) => ({ calendarDate: d, wellnessStartTimeGmt: gmt, wellnessStartTimeLocal: `${d}T00:00:00.0`, wellnessEndTimeGmt: finGmt, wellnessEndTimeLocal: fin, totalSteps: 1 });
    s.agregaResumenes([
      dia('2026-01-10', '2026-01-09T23:00:00.0', '2026-01-10T23:00:00.0', '2026-01-11T00:00:00.0'),
      dia('2026-03-29', '2026-03-28T23:00:00.0', '2026-03-29T22:00:00.0', '2026-03-30T00:00:00.0'),
    ]);
    expect(s.resultado().map((d) => [d.sueno?.acostado, d.sueno?.levantado, d.sueno?.despertares])).toEqual([
      [-30, 420, 2],
      [15, 480, 2],
      // Sin el resumen de ese día no se inventa la hora.
      [null, null, 2],
    ]);
  });

  it('no convierte en 0 los días sin reloj ni los códigos negativos', () => {
    const s = new AcumuladorSalud();
    s.agregaResumenes([
      { calendarDate: '2026-01-03', totalSteps: 0, totalKilocalories: 1600, allDayStress: { aggregatorList: [{ type: 'TOTAL', averageStressLevel: -1 }] } },
      { calendarDate: 'mal' },
      7,
    ]);
    s.agregaSueno([{ calendarDate: '2026-01-04', deepSleepSeconds: 0, lightSleepSeconds: 0 }]);
    expect(s.resultado()).toMatchObject([{ dia: '2026-01-03', pasos: null, estres: null }]);
  });
});

it('reconoce los ficheros por su nombre, no por su ruta', () => {
  expect(clasificaFichero('otra/ruta/x_0_summarizedActivities.json')).toBe('actividades');
  expect(clasificaFichero('UDSFile_2026-01-01_2026-04-10.json')).toBe('resumenes');
  expect(clasificaFichero('a/2026_sleepData.json')).toBe('sueno');
  expect(clasificaFichero('a/2026_healthStatusData.json')).toBe('nocturnas');
  expect(clasificaFichero('a/user_profile.json')).toBe('perfil');
  expect(clasificaFichero('a/user_settings.json')).toBeNull();
});

it('solo lee el sexo del perfil si lo dice claramente', () => {
  expect([{ gender: 'MALE' }, { gender: 'female' }, { gender: null }, { gender: 'OTHER' }, {}, null, [1]].map(leeSexo)).toEqual(['hombre', 'mujer', null, null, null, null, null]);
});
