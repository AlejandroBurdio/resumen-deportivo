import { DIA_MS, diaDe, sumaDias } from '../datos/fechas';
import type { Actividad, DiaSalud, Sueno } from '../datos/modelo';

const VACIO: Omit<DiaSalud, 'dia'> = {
  pasos: null,
  pulsoReposo: null,
  kcal: null,
  estres: null,
  bateriaMaxima: null,
  bateriaMinima: null,
  hrv: null,
  sueno: null,
};

/** Un elemento por día natural, para que los huecos se vean como huecos. */
export function diasSeguidos(dias: readonly DiaSalud[]): DiaSalud[] {
  const primero = dias[0];
  const ultimo = dias.at(-1);
  if (!primero || !ultimo) return [];
  const porDia = new Map(dias.map((d) => [d.dia, d]));
  const salida: DiaSalud[] = [];
  for (let ms = Date.parse(primero.dia); ms <= Date.parse(ultimo.dia); ms += DIA_MS) {
    const dia = diaDe(ms);
    salida.push(porDia.get(dia) ?? { dia, ...VACIO });
  }
  return salida;
}

function media(valores: readonly (number | null)[]): number | null {
  const v = valores.filter((x) => x !== null);
  return v.length === 0 ? null : v.reduce((a, b) => a + b, 0) / v.length;
}

/** Días con dato necesarios para que la media de 7 días sea representativa. */
export const MINIMO_MEDIA = 3;

/** Media de los 7 días naturales que acaban en cada uno. */
export function media7(valores: readonly (number | null)[]): (number | null)[] {
  return valores.map((_, i) => {
    const ventana = valores.slice(Math.max(0, i - 6), i + 1);
    return ventana.filter((v) => v !== null).length < MINIMO_MEDIA ? null : media(ventana);
  });
}

export type Agrupacion = 'noche' | 'semana' | 'mes';

/** Lo que Garmin mide de cada noche; de varias, la media de las que tienen el dato. */
export interface GrupoSueno extends Sueno {
  /** Primer día del grupo. Cada noche lleva la fecha en que se despierta. */
  dia: string;
  noches: number;
}

const SUENO = ['profundo', 'ligero', 'rem', 'despierto', 'dormido', 'puntuacion', 'acostado', 'levantado', 'despertares', 'estres', 'respiracion'] as const;

export function mediaSueno(dia: string, dias: readonly DiaSalud[]): GrupoSueno {
  const noches = dias.flatMap((d) => (d.sueno ? [d.sueno] : []));
  const medias = Object.fromEntries(SUENO.map((c) => [c, media(noches.map((n) => n[c]))])) as unknown as Sueno;
  return { dia, noches: noches.length, ...medias };
}

/** Por noches, por semanas (de lunes a domingo) o por meses. */
export function agrupaSueno(dias: readonly DiaSalud[], por: Agrupacion): GrupoSueno[] {
  const grupos = Map.groupBy(dias, ({ dia }) =>
    por === 'noche' ? dia : por === 'mes' ? `${dia.slice(0, 7)}-01` : sumaDias(dia, -((new Date(dia).getUTCDay() + 6) % 7)),
  );
  return [...grupos].map(([dia, lista]) => mediaSueno(dia, lista));
}

export const NOCHES = {
  todas: 'Todas',
  laborables: 'De domingo a jueves',
  finde: 'De viernes y sábado',
  entreno: 'Tras entrenar',
  descanso: 'Tras descansar',
} as const;
export type ClaveNoches = keyof typeof NOCHES;

/** Las noches que se quieren mirar. La de un día de entreno es la que lleva la fecha del siguiente. */
export function eligeNoches(dias: readonly DiaSalud[], cuales: ClaveNoches, actividades: readonly Actividad[]): DiaSalud[] {
  if (cuales === 'todas') return [...dias];
  const entrenados = new Set(actividades.map((a) => a.dia));
  return dias.filter(({ dia }) => {
    const finde = [0, 6].includes(new Date(dia).getUTCDay());
    if (cuales === 'finde' || cuales === 'laborables') return finde === (cuales === 'finde');
    return entrenados.has(sumaDias(dia, -1)) === (cuales === 'entreno');
  });
}

export const COMPARADAS = {
  pasos: { nombre: 'Pasos', nocturna: false, valor: (d: DiaSalud) => d.pasos },
  pulsoReposo: { nombre: 'Pulso en reposo', nocturna: false, valor: (d: DiaSalud) => d.pulsoReposo },
  estres: { nombre: 'Estrés medio', nocturna: false, valor: (d: DiaSalud) => d.estres },
  bateria: { nombre: 'Body Battery máxima', nocturna: false, valor: (d: DiaSalud) => d.bateriaMaxima },
  dormido: { nombre: 'Tiempo dormido', nocturna: true, valor: (d: DiaSalud) => d.sueno?.dormido ?? null },
  puntuacion: { nombre: 'Puntuación del sueño', nocturna: true, valor: (d: DiaSalud) => d.sueno?.puntuacion ?? null },
  hrv: { nombre: 'HRV', nocturna: true, valor: (d: DiaSalud) => d.hrv },
} as const;
export type ClaveComparada = keyof typeof COMPARADAS;

export interface Comparacion {
  clave: ClaveComparada;
  con: { media: number | null; dias: number };
  sin: { media: number | null; dias: number };
}

/**
 * Compara los días con alguna actividad filtrada y los días sin ninguna. Los
 * que solo tienen actividades fuera del filtro no cuentan en ningún grupo. El
 * sueño y la HRV se toman de la noche siguiente, fechada en el día posterior.
 */
export function comparaEntreno(
  enPeriodo: readonly DiaSalud[],
  todos: readonly DiaSalud[],
  filtradas: readonly Actividad[],
  todas: readonly Actividad[],
): Comparacion[] {
  const conFiltradas = new Set(filtradas.map((a) => a.dia));
  const conAlguna = new Set(todas.map((a) => a.dia));
  const porDia = new Map(todos.map((d) => [d.dia, d]));
  return (Object.keys(COMPARADAS) as ClaveComparada[]).map((clave) => {
    const { valor, nocturna } = COMPARADAS[clave];
    const resume = (dias: readonly DiaSalud[]) => {
      const valores = dias.flatMap(({ dia }) => {
        const d = porDia.get(nocturna ? sumaDias(dia, 1) : dia);
        const v = d ? valor(d) : null;
        return v === null ? [] : [v];
      });
      return { media: media(valores), dias: valores.length };
    };
    return {
      clave,
      con: resume(enPeriodo.filter((d) => conFiltradas.has(d.dia))),
      sin: resume(enPeriodo.filter((d) => !conAlguna.has(d.dia))),
    };
  });
}
