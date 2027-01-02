import { type Azar, limita } from './azar.ts';
import type { Entreno } from './plan.ts';

/** Segundos entre muestras, similar a la grabación inteligente del reloj. */
export const PASO = 10;

/** Límite superior de las zonas 0 a 5; por encima queda la zona 6. */
export const LIMITES_ZONAS = [94, 113, 132, 150, 169, 188] as const;

export interface Muestra {
  /** Segundos desde el inicio, con las pausas incluidas. */
  t: number;
  /** Metros acumulados. */
  distancia: number | null;
  velocidad: number | null;
  altitud: number | null;
  lat: number | null;
  lon: number | null;
  pulso: number | null;
  /** Pasos por minuto. */
  cadencia: number | null;
}

export interface Vuelta {
  inicio: number;
  fin: number;
  /** Segundos en movimiento de cronómetro, sin pausa. */
  duracion: number;
  distancia: number | null;
  pulsoMedio: number | null;
  pulsoMaximo: number | null;
}

export interface Sesion {
  entreno: Entreno;
  muestras: Muestra[];
  vueltas: Vuelta[];
  pausa: { inicio: number; segundos: number } | null;
  /** Tiempo de cronómetro, total y en movimiento, en segundos. */
  duracion: number;
  transcurrido: number;
  movimiento: number;
  distancia: number | null;
  velocidadMedia: number | null;
  velocidadMaxima: number | null;
  subida: number | null;
  bajada: number | null;
  pulsoMedio: number | null;
  pulsoMaximo: number | null;
  /** Segundos en las zonas 0 a 6. */
  zonas: number[] | null;
  cadenciaMedia: number | null;
  cadenciaMaxima: number | null;
  pasos: number | null;
  kcal: number;
}

interface Punto {
  x: number;
  y: number;
}

/** Recorrido circular irregular de la longitud pedida, en metros respecto al inicio. */
function creaRecorrido(azar: Azar, longitud: number): (s: number) => Punto {
  const ondas = [2, 3, 5, 8].map((n) => ({
    n,
    amplitud: azar.entre(0.05, 0.3) / Math.sqrt(n),
    fase: azar.entre(0, 2 * Math.PI),
  }));
  const LADOS = 720;
  const puntos: Punto[] = [];
  for (let i = 0; i <= LADOS; i++) {
    const a = (2 * Math.PI * i) / LADOS;
    const r = ondas.reduce((suma, o) => suma + o.amplitud * Math.sin(o.n * a + o.fase), 1);
    puntos.push({ x: r * Math.cos(a), y: r * Math.sin(a) });
  }
  const origen = puntos[0] ?? { x: 0, y: 0 };
  const acumulado = [0];
  for (let i = 1; i <= LADOS; i++) {
    const a = puntos[i - 1] ?? origen;
    const b = puntos[i] ?? origen;
    acumulado.push((acumulado[i - 1] ?? 0) + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const perimetro = acumulado[LADOS] ?? 1;
  const escala = longitud / perimetro;

  return (s) => {
    const objetivo = limita(s / escala, 0, perimetro);
    let bajo = 0;
    let alto = LADOS;
    while (alto - bajo > 1) {
      const medio = (bajo + alto) >> 1;
      if ((acumulado[medio] ?? 0) <= objetivo) bajo = medio;
      else alto = medio;
    }
    const a = puntos[bajo] ?? origen;
    const b = puntos[alto] ?? origen;
    const desde = acumulado[bajo] ?? 0;
    const f = (objetivo - desde) / ((acumulado[alto] ?? 1) - desde);
    return {
      x: (a.x + (b.x - a.x) * f - origen.x) * escala,
      y: (a.y + (b.y - a.y) * f - origen.y) * escala,
    };
  };
}

/** Perfil de altitud que empieza y acaba a la misma altura. */
function creaPerfil(azar: Azar, longitud: number, desnivelPorKm: number): (s: number) => number {
  const cuestas = Math.max(1, Math.round(longitud / 2500));
  // Cada onda completa sube el doble de su amplitud.
  const amplitud = ((desnivelPorKm * longitud) / 1000 / (2 * cuestas)) * azar.entre(0.7, 1.15);
  const base = azar.entre(610, 760);
  return (s) => {
    const a = (2 * Math.PI * s) / longitud;
    return base + amplitud * (1 - Math.cos(cuestas * a)) + amplitud * 0.25 * Math.sin(3 * cuestas * a);
  };
}

const media = (valores: number[]) => valores.reduce((a, b) => a + b, 0) / valores.length;
const presentes = (valores: (number | null)[]) => valores.filter((v) => v !== null);
const mediaDe = (valores: number[]) => (valores.length > 0 ? Math.round(media(valores)) : null);
const maximoDe = (valores: number[]) => (valores.length > 0 ? Math.max(...valores) : null);

// Punto en mitad del Atlántico: evidencia que los recorridos son inventados.
const ORIGEN = { lat: 38.5, lon: -35.2 };
const METROS_POR_GRADO = 111_320;

export function simula(entreno: Entreno): Sesion {
  const { deporte, azar } = entreno;
  const tramos = Math.round((entreno.minutos * 60) / PASO);
  const duracion = tramos * PASO;

  // 1. Velocidad de cada tramo: ruido suave alrededor de la velocidad del día.
  const objetivo = deporte.velocidad === null ? null : deporte.velocidad * entreno.forma;
  const velocidades: number[] = [];
  let deriva = 0;
  for (let i = 0; i < tramos; i++) {
    deriva = deriva * 0.93 + azar.normal() * 0.035;
    if (objetivo !== null) velocidades.push(objetivo * limita(1 + deriva, 0.6, 1.5));
  }
  const total = objetivo === null ? null : velocidades.reduce((suma, v) => suma + v * PASO, 0);

  // 2. Recorrido y altitud, ajustados a la distancia total.
  const recorrido = deporte.gps && total !== null ? creaRecorrido(azar, total) : null;
  const perfil = deporte.gps && total !== null ? creaPerfil(azar, total, deporte.desnivelPorKm) : null;
  const origen = {
    lat: ORIGEN.lat + azar.entre(-0.02, 0.02),
    lon: ORIGEN.lon + azar.entre(-0.02, 0.02),
  };

  // 3. Una pausa ocasional: el cronómetro se para y el tiempo transcurrido no.
  const pausa =
    tramos > 60 && azar.ocurre(0.3)
      ? { inicio: Math.floor(tramos * azar.entre(0.35, 0.7)) * PASO, segundos: azar.entero(6, 60) * PASO }
      : null;

  // 4. Muestras.
  const muestras: Muestra[] = [];
  let distancia = 0;
  let pulso = 82;
  const pulsoObjetivo = deporte.pulso + azar.normal() * 5;
  // Un WOD va por rondas y una sesión de fuerza, por series con descanso.
  const ronda = deporte.tipo === 'hiit' ? azar.entre(14, 34) : azar.entre(18, 26);
  const empuje = deporte.tipo === 'hiit' ? azar.entre(0.1, 0.5) : 0.34;
  for (let i = 0; i <= tramos; i++) {
    const crono = i * PASO;
    const velocidad = velocidades[Math.min(i, tramos - 1)] ?? null;
    if (i > 0) distancia += (velocidades[i - 1] ?? 0) * PASO;
    const esfuerzo = velocidad !== null && objetivo !== null ? velocidad / objetivo - 1 : empuje * Math.sin((2 * Math.PI * i) / ronda);
    pulso += (pulsoObjetivo + esfuerzo * 70 + (8 * i) / tramos - pulso) * 0.09 + azar.normal() * 0.6;
    const punto = recorrido?.(distancia);
    muestras.push({
      t: crono + (pausa && crono > pausa.inicio ? pausa.segundos : 0),
      distancia: total === null ? null : distancia,
      velocidad,
      altitud: perfil?.(distancia) ?? null,
      lat: punto ? origen.lat + punto.y / METROS_POR_GRADO : null,
      lon: punto
        ? origen.lon + punto.x / (METROS_POR_GRADO * Math.cos((origen.lat * Math.PI) / 180))
        : null,
      pulso: entreno.conPulso ? Math.round(limita(pulso, 60, 192)) : null,
      cadencia:
        deporte.cadencia === null
          ? null
          : 2 * Math.round((deporte.cadencia * (1 + esfuerzo * 0.25)) / 2 + azar.normal()),
    });
  }

  // 5. Totales, siempre calculados a partir de las muestras.
  const pulsos = presentes(muestras.map((m) => m.pulso));
  const cadencias = presentes(muestras.map((m) => m.cadencia));
  const cadenciaMedia = mediaDe(cadencias);
  let subida = 0;
  let bajada = 0;
  muestras.forEach((m, i) => {
    const cambio = (m.altitud ?? 0) - (muestras[i - 1]?.altitud ?? m.altitud ?? 0);
    if (cambio > 0) subida += cambio;
    else bajada -= cambio;
  });

  let zonas: number[] | null = null;
  if (pulsos.length > 0) {
    zonas = [0, 0, 0, 0, 0, 0, 0];
    for (const p of pulsos.slice(1)) {
      const encontrada = LIMITES_ZONAS.findIndex((limite) => p <= limite);
      const zona = encontrada === -1 ? 6 : encontrada;
      zonas[zona] = (zonas[zona] ?? 0) + PASO;
    }
  }

  return {
    entreno,
    muestras,
    vueltas: divideEnVueltas(muestras, deporte.vuelta, pausa),
    pausa,
    duracion,
    transcurrido: duracion + (pausa?.segundos ?? 0),
    movimiento: Math.round(duracion * azar.entre(0.96, 1)),
    distancia: total,
    velocidadMedia: total === null ? null : total / duracion,
    velocidadMaxima: maximoDe(velocidades),
    subida: perfil ? subida : null,
    bajada: perfil ? bajada : null,
    pulsoMedio: mediaDe(pulsos),
    pulsoMaximo: maximoDe(pulsos),
    zonas,
    cadenciaMedia,
    cadenciaMaxima: maximoDe(cadencias),
    pasos: cadenciaMedia === null ? null : Math.round((cadenciaMedia * duracion) / 60),
    kcal: Math.round((duracion / 60) * deporte.kcalPorMinuto * entreno.forma),
  };
}

function divideEnVueltas(muestras: Muestra[], metros: number | null, pausa: Sesion['pausa']): Vuelta[] {
  const cortes = [0];
  muestras.forEach((m, i) => {
    if (metros !== null && i < muestras.length - 1 && (m.distancia ?? 0) >= metros * cortes.length) {
      cortes.push(i);
    }
  });
  cortes.push(muestras.length - 1);

  return cortes.slice(1).map((fin, v) => {
    const tramo = muestras.slice(cortes[v] ?? 0, fin + 1);
    const primera = tramo[0] ?? { t: 0, distancia: null };
    const ultima = tramo.at(-1) ?? primera;
    const pulsos = presentes(tramo.map((m) => m.pulso));
    const pausada = pausa !== null && primera.t <= pausa.inicio && ultima.t > pausa.inicio;
    return {
      inicio: primera.t,
      fin: ultima.t,
      duracion: ultima.t - primera.t - (pausada ? pausa.segundos : 0),
      distancia:
        ultima.distancia === null || primera.distancia === null
          ? null
          : ultima.distancia - primera.distancia,
      pulsoMedio: mediaDe(pulsos),
      pulsoMaximo: maximoDe(pulsos),
    };
  });
}
