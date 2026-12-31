import { leeDia } from './fechas';
import { esRegistro, noNegativo, positivo, registros, texto, type Registro } from './lectura';
import type { DiaSalud, Sueno } from './modelo';

type Parcial = Partial<Omit<DiaSalud, 'dia'>>;

function resumenDiario(r: Registro): Parcial {
  const estres = esRegistro(r.allDayStress) ? registros(r.allDayStress.aggregatorList) : [];
  const bateria = esRegistro(r.bodyBattery) ? registros(r.bodyBattery.bodyBatteryStatList) : [];
  const extremo = (tipo: string) => noNegativo(bateria.find((b) => b.bodyBatteryStatType === tipo)?.statsValue);
  const pulsoReposo = positivo(r.restingHeartRate) ?? positivo(r.currentDayRestingHeartRate);
  const pasos = noNegativo(r.totalSteps);
  return {
    // 0 pasos y ningún pulso: no se llevó el reloj.
    pasos: pasos === 0 && pulsoReposo === null ? null : pasos,
    pulsoReposo,
    kcal: positivo(r.totalKilocalories),
    // Los niveles negativos son códigos de "sin medida".
    estres: noNegativo(estres.find((e) => e.type === 'TOTAL')?.averageStressLevel),
    bateriaMaxima: extremo('HIGHEST'),
    bateriaMinima: extremo('LOWEST'),
  };
}

function sueno(r: Registro): Sueno | null {
  const profundo = noNegativo(r.deepSleepSeconds);
  const ligero = noNegativo(r.lightSleepSeconds);
  const rem = noNegativo(r.remSleepSeconds);
  const fases = [profundo, ligero, rem].filter((f) => f !== null);
  const dormido = fases.reduce((a, b) => a + b, 0);
  const puntuacion = esRegistro(r.sleepScores) ? positivo(r.sleepScores.overallScore) : null;
  if (dormido === 0 && puntuacion === null) return null;
  return {
    profundo,
    ligero,
    rem,
    despierto: noNegativo(r.awakeSleepSeconds),
    dormido: dormido === 0 ? null : dormido,
    puntuacion,
  };
}

function metricasNocturnas(r: Registro): Parcial {
  const hrv = registros(r.metrics).find((m) => /^HRV/i.test(texto(m.type) ?? ''));
  return { hrv: positivo(hrv?.value) };
}

/** Une por día los tres tipos de fichero. Un dato ausente nunca borra otro ya leído. */
export class AcumuladorSalud {
  private readonly dias = new Map<string, DiaSalud>();

  private une(r: Registro, parcial: Parcial): void {
    const dia = leeDia(r.calendarDate);
    if (dia === null) return;
    const presentes = Object.fromEntries(Object.entries(parcial).filter(([, v]) => v !== null));
    if (Object.keys(presentes).length === 0) return;
    const actual = this.dias.get(dia) ?? {
      dia,
      pasos: null,
      pulsoReposo: null,
      kcal: null,
      estres: null,
      bateriaMaxima: null,
      bateriaMinima: null,
      hrv: null,
      sueno: null,
    };
    this.dias.set(dia, { ...actual, ...presentes });
  }

  agregaResumenes(json: unknown): void {
    for (const r of registros(json)) this.une(r, resumenDiario(r));
  }

  agregaSueno(json: unknown): void {
    for (const r of registros(json)) {
      const nuevo = sueno(r);
      const previo = this.dias.get(leeDia(r.calendarDate) ?? '')?.sueno;
      // Si hay dos registros para un día, vale el más largo.
      if (previo && (previo.dormido ?? 0) >= (nuevo?.dormido ?? 0)) continue;
      this.une(r, { sueno: nuevo });
    }
  }

  agregaNocturnas(json: unknown): void {
    for (const r of registros(json)) this.une(r, metricasNocturnas(r));
  }

  resultado(): DiaSalud[] {
    return [...this.dias.values()].sort((a, b) => a.dia.localeCompare(b.dia));
  }
}
