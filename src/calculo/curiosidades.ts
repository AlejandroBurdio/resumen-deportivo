import { CLAVES_DEPORTE, type ClaveDeporte } from '../datos/deportes';
import type { Actividad } from '../datos/modelo';
import { con, DIAS_SEMANA, NOMBRES_MES, num } from '../formato';
import { porDiaYHora, suma } from './resumen';

export const MARATON_KM = 42.195;
export const EVEREST_M = 8849;
const TEIDE_M = 3715;

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

/** "10 días y 23 horas"; null si no llega a un día. */
export function enDias(horas: number | null): string | null {
  if (horas === null || horas < 24) return null;
  const total = Math.floor(horas);
  const d = Math.floor(total / 24);
  const h = total % 24;
  return `${num(d)} ${plural(d, 'día', 'días')}${h > 0 ? ` y ${h} ${plural(h, 'hora', 'horas')}` : ''}`;
}

export function enMaratones(km: number | null): string | null {
  const n = km === null ? 0 : Math.floor(km / MARATON_KM);
  return n < 1 ? null : `${num(n)} ${plural(n, 'maratón', 'maratones')}`;
}

/** Compara con el Everest o, si no se llega, con el Teide. */
export function enMontanas(metros: number | null): string | null {
  if (metros === null) return null;
  const everest = metros >= EVEREST_M;
  const veces = metros / (everest ? EVEREST_M : TEIDE_M);
  if (veces < 1) return null;
  return `${num(veces, veces < 10 && veces % 1 >= 0.05 ? 1 : 0)} ${veces < 1.05 ? 'vez' : 'veces'} la altura del ${everest ? 'Everest' : 'Teide'}`;
}

/** Posición del valor más alto; null si todo es 0. Con empate, el primero. */
export function masAlto(valores: readonly number[]): number | null {
  const maximo = Math.max(0, ...valores);
  return maximo === 0 ? null : valores.indexOf(maximo);
}

export function actividadesPorDiaSemana(actividades: readonly Actividad[]): number[] {
  return porDiaYHora(actividades).map((f) => f.reduce((a, b) => a + b, 0));
}

/** Deportes ordenados por horas, de más a menos. */
export function deportesPorHoras(actividades: readonly Actividad[]): { deporte: ClaveDeporte; horas: number }[] {
  return CLAVES_DEPORTE.flatMap((deporte) => {
    const horas = suma(actividades.filter((a) => a.deporte === deporte), 'horas');
    return horas === null || horas === 0 ? [] : [{ deporte, horas }];
  }).sort((a, b) => b.horas - a.horas);
}

/** Horas de cada mes del año, de enero a diciembre. */
export function horasPorMes(actividades: readonly Actividad[]): number[] {
  const meses = Array<number>(12).fill(0);
  for (const a of actividades) {
    const m = Number(a.dia.slice(5, 7)) - 1;
    meses[m] = (meses[m] ?? 0) + (a.duracion ?? 0) / 3600;
  }
  return meses;
}

export interface Curiosidad {
  clave: string;
  titulo: string;
  texto: string;
  /** Mes (0 = enero) al que se puede ir desde la tarjeta. */
  mes?: number;
}

export function curiosidades(actividades: readonly Actividad[], unSoloAnio: boolean): Curiosidad[] {
  const salida: Curiosidad[] = [];
  const agrega = (clave: string, titulo: string | null, texto: string, mes?: number) => {
    if (titulo !== null) salida.push(mes === undefined ? { clave, titulo, texto } : { clave, titulo, texto, mes });
  };
  agrega('horas', enDias(suma(actividades, 'horas')), 'sin parar, si juntas todos tus entrenos');
  agrega('km', enMaratones(suma(actividades, 'km')), 'es la distancia que has recorrido');
  agrega('desnivel', enMontanas(suma(actividades, 'desnivel')), 'es lo que has subido');

  const meses = horasPorMes(actividades);
  const mejor = masAlto(meses);
  if (unSoloAnio && mejor !== null && meses.filter((m) => m > 0).length > 1) {
    agrega('mes', NOMBRES_MES[mejor] ?? null, `fue tu mes con más horas: ${con(meses[mejor], 'h', 1)}`, mejor);
  }
  if (actividades.length >= 5) {
    const semana = actividadesPorDiaSemana(actividades);
    const dia = masAlto(semana);
    if (dia !== null) {
      const parte = ((semana[dia] ?? 0) / actividades.length) * 100;
      agrega('dia', DIAS_SEMANA[dia] ?? null, `es tu día favorito: reúne el ${num(parte)} % de tus actividades`);
    }
    const manana = actividades.filter((a) => new Date(a.inicioLocal).getUTCHours() < 12).length / actividades.length;
    agrega(
      'hora',
      manana >= 0.5 ? 'De mañanas' : 'De tardes',
      `el ${num(Math.max(manana, 1 - manana) * 100)} % de tus entrenos empieza ${manana >= 0.5 ? 'antes' : 'después'} de las 12`,
    );
  }
  return salida;
}
