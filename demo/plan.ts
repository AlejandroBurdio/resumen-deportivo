import { Azar } from './azar.ts';
import { diasDelAnio, HORA, localAUtc, MINUTO } from './calendario.ts';
import { DEPORTES, type ClaveDeporte, type Deporte } from './deportes.ts';

export interface Entreno {
  deporte: Deporte;
  nombre: string;
  /** Instante UTC de inicio, en segundos enteros como en el FIT. */
  inicio: number;
  minutos: number;
  /** Multiplica la velocidad: recoge la mejora a lo largo del año. */
  forma: number;
  conPulso: boolean;
  conFit: boolean;
  azar: Azar;
}

/** Parón invernal y vacaciones: dan huecos realistas al calendario. */
function esDescanso(dia: number): boolean {
  return (dia >= 43 && dia <= 52) || (dia >= 226 && dia <= 236);
}

/** Probabilidades por día de la semana (0 = domingo). */
function candidatos(semana: number, mes: number): [ClaveDeporte, number][] {
  const verano = mes >= 5 && mes <= 8;
  switch (semana) {
    case 1:
      return [['fuerza', 0.45], ['hiit', 0.6]];
    case 2:
      return [['carrera', 0.8]];
    case 3:
      return verano ? [['natacion', 0.75]] : [['hiit', 0.55], ['natacion', 0.35]];
    case 4:
      return [['carrera', 0.45], ['hiit', 0.6]];
    case 5:
      return [['hiit', 0.55], ['paseo', 0.5]];
    case 6:
      return [['ciclismo', verano ? 0.65 : 0.4], ['trail', 0.6]];
    default:
      return [['senderismo', verano ? 0.15 : 0.35], ['carrera', 0.4]];
  }
}

export function planificaAnio(anio: number, semilla: number): Entreno[] {
  const dias = diasDelAnio(anio);
  const plan: Entreno[] = [];

  const agrega = (clave: ClaveDeporte, dia: number, local: number, azar: Azar) => {
    const deporte = DEPORTES[clave];
    plan.push({
      deporte,
      nombre: azar.elige<string>(deporte.nombres),
      inicio: localAUtc(local),
      minutos: azar.entre(deporte.minutos[0], deporte.minutos[1]),
      forma: 0.95 + (0.11 * dia) / dias.length + azar.normal() * 0.025,
      conPulso: !azar.ocurre(0.015),
      conFit: !azar.ocurre(0.01),
      azar,
    });
  };

  dias.forEach((medianoche, dia) => {
    // Un azar por día: cambiar un día no altera los demás.
    const azar = new Azar(semilla, anio, dia);
    if (dia === 0) {
      // 00:20 local del 1 de enero todavía es el año anterior en UTC.
      agrega('paseo', dia, medianoche + 20 * MINUTO, azar);
      return;
    }
    if (esDescanso(dia)) return;

    const fecha = new Date(medianoche);
    const semana = fecha.getUTCDay();
    const finde = semana === 0 || semana === 6;
    for (const [clave, probabilidad] of candidatos(semana, fecha.getUTCMonth())) {
      if (!azar.ocurre(probabilidad)) continue;
      const hora = finde ? azar.entre(8.5, 10.5) : azar.elige([azar.entre(6.8, 7.6), azar.entre(18.3, 20)]);
      agrega(clave, dia, medianoche + Math.round((hora * HORA) / 1000) * 1000, azar);
      break;
    }
  });

  return plan;
}
