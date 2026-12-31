import { Azar, limita, redondea } from './azar.ts';
import { diasDelAnio, fechaCorta, fechaHora, HORA, localAUtc, MINUTO, utcALocal } from './calendario.ts';
import type { Sesion } from './simulacion.ts';

interface Carga {
  minutos: number;
  kcal: number;
  pasos: number;
  metros: number;
  pulsoMaximo: number;
}

function cargaPorDia(sesiones: readonly Sesion[]): Map<string, Carga> {
  const cargas = new Map<string, Carga>();
  for (const s of sesiones) {
    const fecha = fechaCorta(utcALocal(s.entreno.inicio));
    const c = cargas.get(fecha) ?? { minutos: 0, kcal: 0, pasos: 0, metros: 0, pulsoMaximo: 0 };
    cargas.set(fecha, {
      minutos: c.minutos + s.duracion / 60,
      kcal: c.kcal + s.kcal,
      pasos: c.pasos + (s.pasos ?? 0),
      metros: c.metros + (s.pasos === null ? 0 : (s.distancia ?? 0)),
      pulsoMaximo: Math.max(c.pulsoMaximo, s.pulsoMaximo ?? 0),
    });
  }
  return cargas;
}

function agregadoEstres(tipo: string, estres: number, segundos: number, maximo: number) {
  const reposo = Math.round(segundos * limita(0.75 - estres / 80, 0.1, 0.9));
  const actividad = Math.round(segundos * 0.08);
  const sinClasificar = Math.round(segundos * 0.04);
  const conEstres = segundos - reposo - actividad - sinClasificar;
  const alto = Math.round(conEstres * 0.08);
  const medio = Math.round(conEstres * 0.27);
  return {
    type: tipo,
    averageStressLevel: Math.round(estres),
    maxStressLevel: maximo,
    stressDuration: conEstres,
    restDuration: reposo,
    activityDuration: actividad,
    uncategorizedDuration: sinClasificar,
    totalDuration: segundos,
    lowDuration: conEstres - alto - medio,
    mediumDuration: medio,
    highDuration: alto,
  };
}

/** Resumen diario, sueño y métricas nocturnas de un año, con los huecos propios de un uso real. */
export function generaSalud(anio: number, semilla: number, usuario: number, sesiones: readonly Sesion[]) {
  const cargas = cargaPorDia(sesiones);
  const dias = diasDelAnio(anio);
  const resumenes: object[] = [];
  const suenos: object[] = [];
  const nocturnas: object[] = [];

  dias.forEach((medianoche, dia) => {
    const azar = new Azar(semilla, anio, dia, 77);
    const calendarDate = fechaCorta(medianoche);
    const hoy = cargas.get(calendarDate);
    const ayer = cargas.get(fechaCorta(medianoche - 24 * HORA));
    const fatiga = limita((ayer?.minutos ?? 0) / 180, 0, 1);
    const avance = dia / dias.length;
    const finde = [0, 6].includes(new Date(medianoche).getUTCDay());

    const sinReloj = azar.ocurre(0.02);
    const sinSueno = sinReloj || azar.ocurre(0.03);

    const reposo = Math.round(55 - 4 * avance + 3 * fatiga + azar.normal() * 1.4);
    const estres = limita((finde ? 25 : 32) + 5 * fatiga + azar.normal() * 5, 10, 65);
    const calidad = limita(76 - 6 * fatiga + azar.normal() * 9, 35, 98);

    // --- Sueño: la fecha es la del día en que se despierta. ---
    const horas = limita(7.1 + (finde ? 0.6 : 0) + (calidad - 76) / 40 + azar.normal() * 0.45, 4.2, 9.8);
    const despertar = medianoche + Math.round((finde ? 8.1 : 6.6) * 60 + azar.normal() * 12) * MINUTO;
    const minutos = Math.round(horas * 60);
    const profundo = Math.round(minutos * limita(0.18 + azar.normal() * 0.03, 0.08, 0.3));
    const rem = Math.round(minutos * limita(0.21 + azar.normal() * 0.035, 0.08, 0.33));
    const despierto = Math.max(0, Math.round(16 - (calidad - 76) / 3 + azar.normal() * 7));
    if (!sinSueno) {
      const fin = localAUtc(despertar);
      // Algunas noches llegan sin puntuación ni REM.
      const incompleta = azar.ocurre(0.02);
      suenos.push({
        sleepStartTimestampGMT: fechaHora(fin - (minutos + despierto) * MINUTO),
        sleepEndTimestampGMT: fechaHora(fin),
        calendarDate,
        sleepWindowConfirmationType: incompleta ? 'UNCONFIRMED' : 'ENHANCED_CONFIRMED_FINAL',
        deepSleepSeconds: profundo * 60,
        lightSleepSeconds: (minutos - profundo - (incompleta ? 0 : rem)) * 60,
        ...(incompleta ? {} : { remSleepSeconds: rem * 60 }),
        awakeSleepSeconds: despierto * 60,
        unmeasurableSeconds: 0,
        retro: false,
        awakeCount: Math.round(despierto / 12),
        avgSleepStress: redondea(estres * 0.55, 2),
        ...(incompleta
          ? {}
          : {
              sleepScores: {
                overallScore: Math.round(calidad),
                qualityScore: Math.round(limita(calidad + azar.normal() * 5, 20, 100)),
                durationScore: Math.round(limita(horas * 12, 20, 100)),
                recoveryScore: Math.round(limita(calidad + azar.normal() * 6, 20, 100)),
                feedback: calidad >= 80 ? 'POSITIVE_DEEP' : 'NEUTRAL',
              },
            }),
      });

      const hrv = limita(52 + 6 * avance - 7 * fatiga - (estres - 30) / 4 + azar.normal() * 4, 22, 95);
      const enRango = hrv >= 42 && hrv <= 66;
      nocturnas.push({
        calendarDate,
        createTimestampGMT: fechaHora(fin),
        metrics: [
          {
            type: 'HRV',
            value: Math.round(hrv),
            baselineLowerLimit: 42,
            baselineUpperLimit: 66,
            status: enRango ? 'IN_RANGE' : 'OUT_OF_RANGE',
          },
          { type: 'HR', value: reposo + 2, baselineLowerLimit: 48, baselineUpperLimit: 60, status: 'IN_RANGE' },
          { type: 'SPO2', value: azar.entero(94, 98), status: 'IN_RANGE' },
          { type: 'RESPIRATION', value: redondea(14 + azar.normal() * 0.6, 1), status: 'IN_RANGE' },
        ],
      });
    }

    // --- Resumen diario. Sin reloj no hay medidas: los campos faltan, no valen 0. ---
    const inicio = localAUtc(medianoche);
    const fin = localAUtc(medianoche + 24 * HORA);
    const segundos = (fin - inicio) / 1000;
    const base = {
      userProfilePK: usuario,
      calendarDate,
      durationInMilliseconds: fin - inicio,
      wellnessStartTimeGmt: fechaHora(inicio),
      wellnessEndTimeGmt: fechaHora(fin),
      wellnessStartTimeLocal: fechaHora(medianoche),
      wellnessEndTimeLocal: fechaHora(medianoche + 24 * HORA),
      bmrKilocalories: 1680,
      dailyStepGoal: 8000,
      source: 0,
    };
    if (sinReloj) {
      resumenes.push({ ...base, totalKilocalories: 1680, includesWellnessData: false });
      return;
    }
    const pasosDiarios = Math.round(limita((finde ? 5200 : 6600) + azar.normal() * 1700, 900, 16000));
    const activas = Math.round(pasosDiarios * 0.035 + (hoy?.kcal ?? 0));
    const minimo = Math.round(limita(24 - calidad / 8 + azar.normal() * 5, 5, 45));
    const carga = Math.round(limita(calidad * 0.8 - estres * 0.2 + azar.normal() * 5, 15, 85));
    const maximo = Math.min(100, minimo + carga);
    const suenoSegundos = sinSueno ? 0 : minutos * 60;
    resumenes.push({
      ...base,
      totalKilocalories: 1680 + activas,
      activeKilocalories: activas,
      totalSteps: pasosDiarios + (hoy?.pasos ?? 0),
      totalDistanceMeters: Math.round(pasosDiarios * 0.74 + (hoy?.metros ?? 0)),
      moderateIntensityMinutes: Math.round((hoy?.minutos ?? 0) * 0.45),
      vigorousIntensityMinutes: Math.round((hoy?.minutos ?? 0) * 0.35),
      minHeartRate: reposo - azar.entero(2, 5),
      maxHeartRate: Math.max(hoy?.pulsoMaximo ?? 0, azar.entero(105, 128)),
      restingHeartRate: reposo,
      currentDayRestingHeartRate: reposo,
      includesWellnessData: true,
      allDayStress: {
        userProfilePK: usuario,
        calendarDate,
        aggregatorList: [
          agregadoEstres('TOTAL', estres, segundos, azar.entero(78, 99)),
          agregadoEstres('AWAKE', estres * 1.25, segundos - suenoSegundos, azar.entero(78, 99)),
          ...(sinSueno ? [] : [agregadoEstres('ASLEEP', estres * 0.55, suenoSegundos, azar.entero(40, 70))]),
        ],
      },
      bodyBattery: {
        userProfilePK: usuario,
        calendarDate,
        chargedValue: carga,
        drainedValue: Math.round(limita(carga + azar.normal() * 6, 10, 95)),
        bodyBatteryStatList: [
          {
            bodyBatteryStatType: 'HIGHEST',
            statsValue: maximo,
            statTimestamp: fechaHora(localAUtc(despertar)),
          },
          {
            bodyBatteryStatType: 'LOWEST',
            statsValue: minimo,
            statTimestamp: fechaHora(fin - 40 * MINUTO),
          },
        ],
      },
    });
  });

  return { resumenes, suenos, nocturnas };
}
