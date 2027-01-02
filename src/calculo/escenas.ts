import { CLAVES_DEPORTE, DEPORTES, type ClaveDeporte } from '../datos/deportes';
import { DIA_MS, diaDe } from '../datos/fechas';
import { esRegistro, positivo, registros, texto } from '../datos/lectura';
import type { Actividad } from '../datos/modelo';
import { con, num } from '../formato';
import { enMontanas } from './curiosidades';
import { ejercicioDe, figuraDe, nombreTipo } from './reparto';
import { porDia, suma } from './resumen';

/** Un deporte de la persona, listo para subir al escenario. */
export interface Papel {
  clave: string;
  deporte: ClaveDeporte;
  nombre: string;
  figura: string;
  actividades: Actividad[];
  horas: number | null;
}

/** Con menos actividades que esto, un deporte suelto va en el grupo de «otros». */
const SUELTOS = 4;

const FIGURA: Record<ClaveDeporte, string> = {
  natacion: 'nadar',
  carrera: 'correr',
  ciclismo: 'bici',
  senderismo: 'senderismo',
  trail: 'trail',
  paseo: 'andar',
  fuerza: 'fuerza',
  hiit: 'hiit',
  otros: 'otros',
};

/** Los de gimnasio se cuentan por entrenos, no por distancia. */
export const esDeGimnasio = (clave: string): boolean => clave === 'fuerza' || clave === 'hiit';

/** Yoga, remo o pádel salen con su nombre, no en el cajón de «otros» en el que los agrupan las gráficas. */
export function papelDe(a: Actividad): { clave: string; nombre: string; figura: string } {
  if (a.deporte !== 'otros') {
    return { clave: a.deporte, nombre: DEPORTES[a.deporte], figura: FIGURA[a.deporte] };
  }
  const nombre = nombreTipo(a.tipo);
  return { clave: nombre, nombre, figura: figuraDe(a.tipo) };
}

/** Los deportes, de más a menos horas; los de gimnasio abren si están entre los tres primeros. */
export function papeles(actividades: readonly Actividad[]): Papel[] {
  const grupos = new Map<string, Papel>();
  for (const a of actividades) {
    const p = papelDe(a);
    const grupo = grupos.get(p.clave);
    if (grupo) grupo.actividades.push(a);
    else grupos.set(p.clave, { ...p, deporte: a.deporte, actividades: [a], horas: null });
  }
  const lista = [...grupos.values()].map((p) => ({ ...p, horas: suma(p.actividades, 'horas') }));
  lista.sort((a, b) => (b.horas ?? 0) - (a.horas ?? 0) || CLAVES_DEPORTE.indexOf(a.deporte) - CLAVES_DEPORTE.indexOf(b.deporte));

  // Con muchos deportes raros, los menos practicados comparten escena.
  const raros = lista.filter((p) => !(p.clave in DEPORTES));
  const resto = raros.slice(SUELTOS);
  if (resto.length > 1) {
    const juntas = resto.flatMap((p) => p.actividades).sort((a, b) => a.inicioLocal - b.inicioLocal);
    const papel: Papel = {
      clave: 'otros',
      deporte: 'otros',
      nombre: 'Otros deportes',
      figura: 'otros',
      actividades: juntas,
      horas: suma(juntas, 'horas'),
    };
    const fuera = new Set(resto);
    lista.splice(0, lista.length, ...lista.filter((p) => !fuera.has(p)), papel);
  }
  const delante = lista.slice(0, 3).filter((p) => esDeGimnasio(p.clave));
  return [...delante, ...lista.filter((p) => !delante.includes(p))];
}

/** Metros que avanza una rueda de carretera en una vuelta. */
const RUEDA = 2.1;
const CALLE = 25;
const PISTA = 400;

const veces = (n: number, una: string, varias: string) => `${num(n)} ${n === 1 ? una : varias}`;

/** Un titular que se pueda imaginar y la línea que lo explica. */
export function titular(p: Papel): { titulo: string; texto: string } {
  const n = p.actividades.length;
  const dias = porDia(p.actividades).size;
  const metros = (suma(p.actividades, 'km') ?? 0) * 1000;
  const kms = metros >= 1000 ? con(metros / 1000, 'km') : null;
  const horas = p.horas === null ? null : con(p.horas, 'h', p.horas < 10 ? 1 : 0);
  const subida = suma(p.actividades, 'desnivel');
  const montes = enMontanas(subida);
  const junta = (...partes: (string | null)[]) => `${partes.filter((x) => x !== null).join(', ')}.`;
  const enDias = `en ${veces(dias, 'día', 'días')}`;

  switch (p.clave) {
    case 'paseo':
      return {
        titulo: kms ? `${kms} andando` : veces(n, 'paseo', 'paseos'),
        texto: `${veces(n, 'paseo', 'paseos')} ${enDias}${horas ? `, ${horas}` : ''}. La sierra sube donde más anduviste y las banderas son tus días más largos.`,
      };
    case 'ciclismo':
      if (metros >= 1000) return { titulo: `Tus ruedas han dado ${veces(Math.round(metros / RUEDA / 1000) * 1000, 'vuelta', 'vueltas')}`, texto: junta(`${kms ?? ''} en ${veces(n, 'salida', 'salidas')}`, horas) };
      break;
    case 'carrera':
      if (metros >= PISTA) return { titulo: `${veces(Math.round(metros / PISTA), 'vuelta', 'vueltas')} a una pista de atletismo`, texto: junta(`${kms ?? con(metros, 'm')} en ${veces(n, 'carrera', 'carreras')}`, horas) };
      break;
    case 'natacion':
      if (metros >= CALLE) return { titulo: `${veces(Math.round(metros / CALLE), 'largo', 'largos')} de piscina`, texto: junta(`${kms ? con(metros / 1000, 'km', 1) : con(metros, 'm')} en ${veces(n, 'sesión', 'sesiones')}`, horas, 'en largos de 25 metros') };
      break;
    case 'senderismo':
    case 'trail':
      if (montes) return { titulo: `Has subido ${montes}`, texto: junta(`${con(subida, 'm')} de subida en ${veces(n, 'salida', 'salidas')}`, kms, horas) };
      if (kms) return { titulo: `${kms} ${p.clave === 'trail' ? 'corriendo por el monte' : 'de sendero'}`, texto: junta(veces(n, 'salida', 'salidas'), horas, subida === null ? null : `${con(subida, 'm')} de subida`) };
      break;
    case 'fuerza':
      return { titulo: `${veces(n, 'entreno', 'entrenos')} de fuerza`, texto: 'Cada disco es un entreno. El grosor es lo que duró y el color, lo duro que fue.' };
    case 'hiit':
      return { titulo: `${veces(n, 'sesión', 'sesiones')} de HIIT`, texto: 'Cada disco es una sesión. El grosor es lo que duró y el color, cómo fue.' };
  }
  return { titulo: `${p.nombre}, ${veces(n, 'vez', 'veces')}`, texto: junta(enDias.replace(/^e/, 'E'), horas, kms) };
}

export interface Movimiento {
  clave: string;
  nombre: string;
  figura: string;
  parecido: boolean;
  dias: number;
  /** null si el reloj no contó repeticiones. */
  reps: number | null;
  series: number;
  /** En qué entrenos salió. */
  entrenos: { actividad: Actividad; reps: number | null; series: number }[];
}

/** Los ejercicios que reconoció el reloj, por días. */
export function movimientosDe(actividades: readonly Actividad[]): { lista: Movimiento[]; conEjercicios: number } {
  const lista = new Map<string, Movimiento>();
  let conEjercicios = 0;
  for (const a of actividades) {
    let alguno = false;
    for (const s of registros(a.original.summarizedExerciseSets).filter(esRegistro)) {
      const e = ejercicioDe(texto(s.category), texto(s.subCategory));
      if (!e) continue;
      alguno = true;
      const reps = positivo(s.reps);
      let m = lista.get(e.clave);
      if (!m) {
        m = { ...e, dias: 0, reps: null, series: 0, entrenos: [] };
        lista.set(e.clave, m);
      }
      let suyo = m.entrenos.at(-1);
      if (suyo?.actividad !== a) {
        suyo = { actividad: a, reps: null, series: 0 };
        m.entrenos.push(suyo);
      }
      const series = positivo(s.sets) ?? 0;
      m.series += series;
      suyo.series += series;
      if (reps !== null) {
        m.reps = (m.reps ?? 0) + reps;
        suyo.reps = (suyo.reps ?? 0) + reps;
      }
    }
    if (alguno) conEjercicios++;
  }
  const salida = [...lista.values()].map((m) => ({ ...m, dias: new Set(m.entrenos.map((x) => x.actividad.dia)).size }));
  return { lista: salida.sort((a, b) => b.dias - a.dias || (b.reps ?? 0) - (a.reps ?? 0)), conEjercicios };
}

/** Horas de cada día del año, desde el 1 de enero. */
export function horasPorDia(actividades: readonly Actividad[], anio: number): number[] {
  const inicio = Date.UTC(anio, 0, 1);
  const total = Math.round((Date.UTC(anio + 1, 0, 1) - inicio) / DIA_MS);
  const dias = porDia(actividades);
  return Array.from({ length: total }, (_, i) => suma(dias.get(diaDe(inicio + i * DIA_MS)) ?? [], 'horas') ?? 0);
}
