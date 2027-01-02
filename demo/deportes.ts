export interface Deporte {
  /** Valor de `activityType` en la exportación. */
  tipo: string;
  /** Valor de `sportType` en la exportación. */
  grupo: string;
  fit: { sport: string; subSport: string };
  nombres: readonly [string, ...string[]];
  gps: boolean;
  /** m/s; null si el deporte no mide distancia. */
  velocidad: number | null;
  /** Minutos: mínimo y máximo. */
  minutos: readonly [number, number];
  /** Pulso medio típico. */
  pulso: number;
  kcalPorMinuto: number;
  /** Pasos por minuto; null si no se cuentan. */
  cadencia: number | null;
  /** Desnivel positivo aproximado, en metros por kilómetro. */
  desnivelPorKm: number;
  /** Metros por vuelta automática; null si hay una sola vuelta. */
  vuelta: number | null;
}

export const DEPORTES = {
  carrera: {
    tipo: 'running',
    grupo: 'RUNNING',
    fit: { sport: 'running', subSport: 'generic' },
    nombres: ['Valdeprueba Carrera', 'Rodaje suave', 'Series en la pista', 'Tirada larga'],
    gps: true,
    velocidad: 2.75,
    minutos: [30, 80],
    pulso: 150,
    kcalPorMinuto: 11.5,
    cadencia: 166,
    desnivelPorKm: 7,
    vuelta: 1000,
  },
  trail: {
    tipo: 'trail_running',
    grupo: 'RUNNING',
    fit: { sport: 'running', subSport: 'trail' },
    nombres: ['Trail por la Sierra Inventada', 'Subida al Pico Ejemplo'],
    gps: true,
    velocidad: 2.2,
    minutos: [55, 130],
    pulso: 154,
    kcalPorMinuto: 12,
    cadencia: 158,
    desnivelPorKm: 34,
    vuelta: 1000,
  },
  ciclismo: {
    tipo: 'cycling',
    grupo: 'CYCLING',
    fit: { sport: 'cycling', subSport: 'generic' },
    nombres: ['Valdeprueba Ciclismo', 'Vuelta al embalse', 'Ruta con el grupo'],
    gps: true,
    velocidad: 6.7,
    minutos: [60, 190],
    pulso: 136,
    kcalPorMinuto: 9.5,
    cadencia: null,
    desnivelPorKm: 10,
    vuelta: 5000,
  },
  natacion: {
    tipo: 'lap_swimming',
    grupo: 'SWIMMING',
    fit: { sport: 'swimming', subSport: 'lapSwimming' },
    nombres: ['Natación en piscina', 'Técnica y series'],
    gps: false,
    velocidad: 0.72,
    minutos: [28, 60],
    pulso: 131,
    kcalPorMinuto: 8.5,
    cadencia: null,
    desnivelPorKm: 0,
    vuelta: 500,
  },
  senderismo: {
    tipo: 'hiking',
    grupo: 'HIKING',
    fit: { sport: 'hiking', subSport: 'generic' },
    nombres: ['Ruta de los Molinos', 'Senda del Río Ficticio', 'Cresta del Ejemplo'],
    gps: true,
    velocidad: 1.15,
    minutos: [120, 290],
    pulso: 114,
    kcalPorMinuto: 6.2,
    cadencia: 102,
    desnivelPorKm: 42,
    vuelta: 1000,
  },
  fuerza: {
    tipo: 'strength_training',
    grupo: 'TRAINING',
    fit: { sport: 'training', subSport: 'strengthTraining' },
    nombres: ['Fuerza', 'Fuerza: tren inferior', 'Fuerza: tren superior'],
    gps: false,
    velocidad: null,
    minutos: [30, 60],
    pulso: 108,
    kcalPorMinuto: 5.5,
    cadencia: null,
    desnivelPorKm: 0,
    vuelta: null,
  },
  hiit: {
    tipo: 'hiit',
    grupo: 'FITNESS_EQUIPMENT',
    fit: { sport: 'hiit', subSport: 'hiit' },
    nombres: ['WOD', 'HIIT', 'WOD por parejas'],
    gps: false,
    velocidad: null,
    minutos: [22, 52],
    pulso: 142,
    kcalPorMinuto: 10.5,
    cadencia: null,
    desnivelPorKm: 0,
    vuelta: null,
  },
  paseo: {
    tipo: 'walking',
    grupo: 'WALKING',
    fit: { sport: 'walking', subSport: 'generic' },
    nombres: ['Paseo', 'Paseo por el parque'],
    gps: true,
    velocidad: 1.35,
    minutos: [30, 75],
    pulso: 97,
    kcalPorMinuto: 4.3,
    cadencia: 108,
    desnivelPorKm: 5,
    vuelta: 1000,
  },
} as const satisfies Record<string, Deporte>;

export type ClaveDeporte = keyof typeof DEPORTES;
