import {
  actividadesPorDiaSemana,
  deportesPorHoras,
  enDias,
  enMaratones,
  enMontanas,
  horasPorMes,
  MARATON_KM,
  masAlto,
} from '../calculo/curiosidades';
import { esDeGimnasio, horasPorDia, movimientosDe, papelDe, papeles, titular as titularDe } from '../calculo/escenas';
import { recordsGenerales } from '../calculo/records';
import { gestoDe } from '../calculo/reparto';
import type { Silueta } from '../calculo/recorrido';
import { porDia, rachaMasLarga, suma } from '../calculo/resumen';
import { DEPORTES, type ClaveDeporte } from '../datos/deportes';
import { DIA_MS } from '../datos/fechas';
import type { Actividad, DiaSalud } from '../datos/modelo';
import type { Disco } from '../figuras/pilas';
import { COLORES, SIN_TIPO } from '../ui/colores';
import type { Quien, Reparto } from '../figuras/teatro';
import { con, DIAS_SEMANA, diaMes, horasMinutos, NOMBRES_MES, num } from '../formato';

export const ESCENAS = {
  portada: 'Portada',
  horas: 'Horas',
  gimnasio: 'Fuerza y HIIT',
  ejercicios: 'Ejercicios',
  deportes: 'Deportes',
  km: 'Kilómetros',
  meses: 'Meses',
  records: 'Récords',
  constancia: 'Constancia',
  rutas: 'Recorridos',
  salud: 'Salud',
  cierre: 'Resumen final',
} as const;
export type ClaveEscena = keyof typeof ESCENAS;

/** Revelan más que un total: solo entran si la persona las elige. */
export const ESCENAS_DELICADAS: readonly ClaveEscena[] = ['rutas', 'salud'];

interface Base {
  /** Lo que cuenta la escena, en una frase, para quien no ve el vídeo. */
  relato: string;
  segundos: number;
  /** Nombre de la escena cuando hay varias del mismo tipo. */
  nombre?: string;
}
export interface Marca {
  /** Posición en el año, entre 0 y 1. */
  fraccion: number;
  /** Largo respecto al día con más horas, entre 0 y 1. */
  largo: number;
  deporte: ClaveDeporte;
}
export type Escena = Base &
  (
    | { clave: 'portada'; figuras: string[]; reparto: Reparto }
    | { clave: 'ejercicios'; titulo: string; movimientos: { nombre: string; dato: string; figura: string; quien: Quien }[] }
    | { clave: 'gimnasio'; figura: string; titulo: string; texto: string; mes: number; discos: Disco[]; quien: Quien }
    | { clave: 'horas'; horas: number; nota: string | null }
    | { clave: 'km'; km: number; maratones: number; notas: string[] }
    /** `andado`: horas de cada día, para levantar la sierra. */
    | { clave: 'deportes'; titulo: string; texto: string; figura: string; quien: Quien; andado: number[] | null }
    | { clave: 'meses'; horas: number[]; mejor: number }
    | { clave: 'records'; filas: { titulo: string; valor: string; pie: string }[]; figura: string; quien: Quien }
    | { clave: 'constancia'; dias: number; periodo: string; semana: number[]; favorito: number }
    | { clave: 'rutas'; siluetas: { silueta: Silueta; deporte: ClaveDeporte }[]; total: number }
    | { clave: 'salud'; filas: { titulo: string; valor: string }[]; quien: Quien }
    | { clave: 'cierre'; filas: { titulo: string; valor: string }[]; reparto: Reparto }
  );

export interface Guion {
  anio: number;
  titular: string;
  marcas: Marca[];
  /** Deportes con más horas; dan color a las escenas. */
  colores: [ClaveDeporte, ClaveDeporte];
  esDemo: boolean;
  escenas: Escena[];
}

export interface Entrada {
  anio: number;
  actividades: readonly Actividad[];
  dias: readonly DiaSalud[];
  siluetas: readonly { silueta: Silueta; deporte: ClaveDeporte }[];
  nombre: string;
  esDemo: boolean;
  elegidas: ReadonlySet<ClaveEscena>;
  /** Color del disco de cada entreno según su pulso, por id. */
  discos?: ReadonlyMap<string, string>;
  /** Quién sale: uno siempre o los dos por turnos. */
  elenco?: 'alternan' | Quien;
}

const MOVIMIENTOS = 4;
const SALIDAS = 3;
/** Segundos que dura cada ejercicio en pantalla. */
export const POR_MOVIMIENTO = 1.6;

export function marcasDe(actividades: readonly Actividad[], anio: number): Marca[] {
  const inicio = Date.UTC(anio, 0, 1);
  const total = (Date.UTC(anio + 1, 0, 1) - inicio) / DIA_MS;
  const dias = [...porDia(actividades)].map(([dia, lista]) => {
    const horas = suma(lista, 'horas') ?? 0;
    const principal = [...lista].sort((a, b) => (b.duracion ?? 0) - (a.duracion ?? 0))[0];
    return { dia, horas, deporte: principal?.deporte ?? 'otros' };
  });
  const maximo = Math.max(1e-9, ...dias.map((d) => d.horas));
  return dias
    .map(({ dia, horas, deporte }) => ({
      fraccion: ((Date.parse(dia) - inicio) / DIA_MS + 0.5) / total,
      largo: 0.18 + 0.82 * Math.sqrt(horas / maximo),
      deporte,
    }))
    .sort((a, b) => a.fraccion - b.fraccion);
}

function media(valores: readonly (number | null | undefined)[]): number | null {
  const v = valores.filter((x) => x !== null && x !== undefined);
  return v.length === 0 ? null : v.reduce((a, b) => a + b, 0) / v.length;
}

/** Solo crea las escenas que tienen datos: nunca enseña un 0 inventado. */
export function creaGuion({ anio, actividades, dias, siluetas, nombre, esDemo, elegidas, discos = new Map(), elenco = 'alternan' }: Entrada): Guion {
  const horas = suma(actividades, 'horas');
  const km = suma(actividades, 'km');
  const desnivel = suma(actividades, 'desnivel');
  const deportes = deportesPorHoras(actividades);
  const meses = horasPorMes(actividades);
  const mejor = masAlto(meses);
  const racha = rachaMasLarga(actividades);
  const semana = actividadesPorDiaSemana(actividades);
  const favorito = masAlto(semana);
  const titular = nombre.trim() ? `El año de ${nombre.trim().slice(0, 24)}` : 'Tu año';

  const reparto: Reparto = elenco === 'alternan' ? 'dos' : elenco;
  let turno = 0;
  const quien = (): Quien => (elenco === 'alternan' ? (turno++ % 2 === 0 ? 'chico' : 'chica') : elenco);
  const actos = papeles(actividades).filter((p) => p.horas !== null && p.horas >= 1);
  const gimnasio = actos.filter((p) => esDeGimnasio(p.clave));
  const salidas = actos.filter((p) => !gimnasio.includes(p)).slice(0, gimnasio.length > 0 ? SALIDAS : SALIDAS + 1);
  // En la portada van cambiando de deporte.
  const figuras = [...new Set(actos.map((p) => gestoDe(p.figura)))].slice(0, 4);

  const pilas = gimnasio.flatMap((p): Escena[] => {
    const porMes = horasPorMes(p.actividades);
    const mes = masAlto(porMes);
    if (mes === null) return [];
    const { titulo } = titularDe(p);
    const n = p.actividades.filter((a) => Number(a.dia.slice(5, 7)) - 1 === mes).length;
    const texto = `${NOMBRES_MES[mes] ?? ''} fue tu mes: ${con(n, n === 1 ? 'entreno' : 'entrenos')}, ${con(porMes[mes], 'h', 1)}.`;
    return [
      {
        clave: 'gimnasio',
        nombre: p.nombre,
        figura: p.figura,
        segundos: 3.6,
        titulo,
        texto,
        mes,
        discos: p.actividades.map((a) => ({ mes: Number(a.dia.slice(5, 7)) - 1, duracion: a.duracion ?? 0, color: discos.size === 0 ? COLORES[p.deporte] : (discos.get(a.id) ?? SIN_TIPO) })),
        quien: quien(),
        relato: `${titulo}, apilados por meses. ${texto}`,
      },
    ];
  });
  // En el vídeo no hay sitio para aclarar que una figura solo se parece: salen las exactas.
  const movimientos = movimientosDe(gimnasio.flatMap((p) => p.actividades))
    .lista.filter((m) => m.figura !== 'otros' && !m.parecido)
    .slice(0, MOVIMIENTOS)
    .map((m) => ({
      nombre: m.nombre,
      dato: `${con(m.dias, m.dias === 1 ? 'día' : 'días')}${m.reps === null ? '' : `, ${num(m.reps)} repeticiones`}`,
      figura: m.figura,
      quien: quien(),
    }));
  const ejercicios: Escena | null =
    movimientos.length === 0
      ? null
      : {
          clave: 'ejercicios',
          segundos: Math.max(3, movimientos.length * POR_MOVIMIENTO),
          titulo: 'Lo que más has repetido',
          movimientos,
          relato: `Lo que más has repetido. ${movimientos.map((m) => `${m.nombre}: ${m.dato}`).join('; ')}.`,
        };

  const todas: (Escena | null)[] = [
    { clave: 'portada', segundos: 3.6, figuras: figuras.length > 0 ? figuras : ['otros'], reparto, relato: `${titular}: ${anio}.` },
    horas === null || horas < 1
      ? null
      : { clave: 'horas', segundos: 3.8, horas, nota: enDias(horas), relato: `${con(horas, 'horas')} en movimiento${enDias(horas) ? `: ${enDias(horas) ?? ''} sin parar` : ''}.` },
    ...pilas,
    ejercicios,
    ...salidas.map((p): Escena => {
      const { titulo, texto } = titularDe(p);
      // La segunda frase explica la web, no el vídeo.
      const corto = `${texto.split('. ')[0]?.replace(/\.$/, '') ?? ''}.`;
      return {
        clave: 'deportes',
        nombre: p.nombre,
        segundos: p.clave === 'paseo' ? 4.4 : 3.4,
        titulo,
        texto: corto,
        figura: p.figura,
        quien: quien(),
        andado: p.clave === 'paseo' ? horasPorDia(p.actividades, anio) : null,
        relato: `${p.nombre}. ${titulo}: ${corto}`,
      };
    }),
    km === null || km < 1
      ? null
      : {
          clave: 'km',
          segundos: 4,
          km,
          maratones: Math.floor(km / MARATON_KM),
          notas: [enMaratones(km), enMontanas(desnivel) && `Has subido ${enMontanas(desnivel) ?? ''}`].filter((n) => n !== null),
          relato: `${con(km, 'kilómetros')}${enMaratones(km) ? `, como ${enMaratones(km) ?? ''}` : ''}${desnivel === null ? '' : `, y ${con(desnivel, 'metros')} de subida`}.`,
        },
    mejor === null || meses.filter((m) => m > 0).length < 2
      ? null
      : { clave: 'meses', segundos: 3.8, horas: meses, mejor, relato: `Tu mes con más horas fue ${NOMBRES_MES[mejor]?.toLowerCase() ?? ''}, con ${con(meses[mejor], 'h', 1)}.` },
    ...[recordsGenerales(actividades).slice(0, 3)].map((r): Escena | null =>
      r.length === 0
        ? null
        : {
            clave: 'records',
            segundos: 4.2,
            // Sin el nombre de la actividad: a menudo dice dónde vives o entrenas.
            filas: r.map((x) => ({ titulo: x.titulo, valor: x.valor, pie: `${DEPORTES[x.actividad.deporte]}, ${diaMes(x.actividad.dia)}` })),
            figura: gestoDe(r[0] ? papelDe(r[0].actividad).figura : 'otros'),
            quien: quien(),
            relato: `Tus récords: ${r.map((x) => `${x.titulo.toLowerCase()}, ${x.valor}`).join('; ')}.`,
          },
    ),
    racha === null || favorito === null || actividades.length < 5
      ? null
      : {
          clave: 'constancia',
          segundos: 4,
          dias: racha.dias,
          periodo: racha.dias > 1 ? `${diaMes(racha.desde)} – ${diaMes(racha.hasta)}` : '',
          semana,
          favorito,
          relato: `Tu racha más larga: ${con(racha.dias, racha.dias === 1 ? 'día' : 'días')}. Tu día favorito: ${DIAS_SEMANA[favorito]?.toLowerCase() ?? ''}.`,
        },
    siluetas.length === 0
      ? null
      : {
          clave: 'rutas',
          segundos: 4.4,
          siluetas: elige(siluetas, 48),
          total: siluetas.length,
          relato: `${con(siluetas.length, siluetas.length === 1 ? 'recorrido dibujado' : 'recorridos dibujados')}, sin mapa ni lugar.`,
        },
    ...[filasSalud(dias)].map((filas): Escena | null =>
      filas.length === 0
        ? null
        : { clave: 'salud', segundos: 4, filas, quien: quien(), relato: `${filas.map((f) => `${f.titulo}: ${f.valor}`).join('; ')}.` },
    ),
    {
      clave: 'cierre',
      segundos: 5,
      reparto,
      filas: [
        { titulo: 'Horas', valor: num(horas) },
        { titulo: 'Kilómetros', valor: num(km) },
        { titulo: 'Actividades', valor: num(actividades.length) },
        { titulo: 'Metros de subida', valor: num(desnivel) },
      ].filter((_, i) => [horas, km, 1, desnivel][i] !== null),
      relato: `Resumen de ${anio}: ${[con(horas, 'horas'), con(km, 'kilómetros'), con(actividades.length, 'actividades')].filter((t) => !t.startsWith('sin')).join(', ')}.`,
    },
  ];
  const primero = deportes[0]?.deporte ?? 'carrera';
  return {
    anio,
    titular,
    marcas: marcasDe(actividades, anio),
    colores: [primero, deportes[1]?.deporte ?? primero],
    esDemo,
    escenas: todas.filter((e) => e !== null).filter((e) => elegidas.has(e.clave)),
  };
}

/** Reparte la elección por todo el año en vez de quedarse con los primeros. */
function elige<T>(lista: readonly T[], maximo: number): T[] {
  if (lista.length <= maximo) return [...lista];
  return Array.from({ length: maximo }, (_, i) => lista[Math.floor((i * lista.length) / maximo)]).filter((x) => x !== undefined);
}

function filasSalud(dias: readonly DiaSalud[]): { titulo: string; valor: string }[] {
  const sueno = media(dias.map((d) => d.sueno?.dormido));
  const pulso = media(dias.map((d) => d.pulsoReposo));
  const pasos = media(dias.map((d) => d.pasos));
  return [
    { titulo: 'Sueño por noche', valor: sueno === null ? null : horasMinutos(sueno) },
    { titulo: 'Pulso en reposo', valor: pulso === null ? null : con(pulso, 'ppm') },
    { titulo: 'Pasos al día', valor: pasos === null ? null : num(pasos) },
  ].flatMap(({ titulo, valor }) => (valor === null ? [] : [{ titulo, valor }]));
}

export const duracion = (g: Guion) => g.escenas.reduce((s, e) => s + e.segundos, 0);

/** Escena que corresponde a un instante y segundos que lleva en pantalla. */
export function escenaEn(g: Guion, t: number): { indice: number; local: number } {
  let resto = Math.max(0, t);
  for (const [indice, e] of g.escenas.entries()) {
    if (resto < e.segundos || indice === g.escenas.length - 1) return { indice, local: Math.min(resto, e.segundos) };
    resto -= e.segundos;
  }
  return { indice: 0, local: 0 };
}

export const inicioDe = (g: Guion, indice: number) => g.escenas.slice(0, indice).reduce((s, e) => s + e.segundos, 0);
