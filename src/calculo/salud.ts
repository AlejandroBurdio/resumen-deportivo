import { DIA_MS, diaDe, sumaDias } from '../datos/fechas';
import type { Actividad, DiaSalud } from '../datos/modelo';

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

export interface GrupoSueno {
  /** Primer día del grupo. */
  dia: string;
  noches: number;
  profundo: number | null;
  ligero: number | null;
  rem: number | null;
  despierto: number | null;
}

/** Fases por noche o, si hay demasiadas para distinguirlas, media por semana (de lunes a domingo). */
export function agrupaSueno(dias: readonly DiaSalud[], porSemana: boolean): GrupoSueno[] {
  const grupos = Map.groupBy(dias, (d) =>
    porSemana ? sumaDias(d.dia, -((new Date(d.dia).getUTCDay() + 6) % 7)) : d.dia,
  );
  return [...grupos].map(([dia, lista]) => {
    const noches = lista.flatMap((d) => (d.sueno ? [d.sueno] : []));
    const fase = (f: 'profundo' | 'ligero' | 'rem' | 'despierto') => media(noches.map((n) => n[f]));
    return {
      dia,
      noches: noches.length,
      profundo: fase('profundo'),
      ligero: fase('ligero'),
      rem: fase('rem'),
      despierto: fase('despierto'),
    };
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
