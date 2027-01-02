import type { ClaveDeporte } from './deportes';
import type { Registro } from './lectura';

/** En todo el modelo, null significa "sin datos". */
export interface Actividad {
  id: string;
  nombre: string | null;
  /** Tipo original de la exportación. */
  tipo: string | null;
  deporte: ClaveDeporte;
  inicioUtc: number | null;
  /** Hora local de la actividad escrita como si fuera UTC. */
  inicioLocal: number;
  /** Día local, AAAA-MM-DD. */
  dia: string;
  /** Metros. */
  distancia: number | null;
  /** Segundos. */
  duracion: number | null;
  movimiento: number | null;
  transcurrido: number | null;
  /** Metros. */
  subida: number | null;
  bajada: number | null;
  /** m/s. */
  velocidadMedia: number | null;
  velocidadMaxima: number | null;
  pulsoMedio: number | null;
  pulsoMaximo: number | null;
  kcal: number | null;
  /** Pasos por minuto. */
  cadencia: number | null;
  pasos: number | null;
  /** Segundos en cada zona de pulso, desde la 0. */
  zonas: number[] | null;
  /** false si distancia/duración no coincide con la velocidad media exportada. */
  velocidadCuadra: boolean | null;
  original: Registro;
}

export interface Sueno {
  /** Segundos de cada fase. */
  profundo: number | null;
  ligero: number | null;
  rem: number | null;
  despierto: number | null;
  /** Tiempo dormido, sin contar el tiempo despierto. */
  dormido: number | null;
  puntuacion: number | null;
  /** Hora local en minutos desde la medianoche en que empieza el día: −30 son las 23:30 de la víspera. */
  acostado: number | null;
  levantado: number | null;
  despertares: number | null;
  /** Estrés medio mientras se duerme, de 0 a 100. */
  estres: number | null;
  /** Respiraciones por minuto. */
  respiracion: number | null;
}

export interface DiaSalud {
  dia: string;
  pasos: number | null;
  pulsoReposo: number | null;
  kcal: number | null;
  estres: number | null;
  bateriaMaxima: number | null;
  bateriaMinima: number | null;
  /** Milisegundos. */
  hrv: number | null;
  sueno: Sueno | null;
}

export interface Datos {
  /** El que dice el perfil de Garmin; solo sirve para elegir la figura. */
  sexo: 'hombre' | 'mujer' | null;
  actividades: Actividad[];
  dias: DiaSalud[];
  avisos: string[];
}

export interface Progreso {
  /** Entre 0 y 1, según los bytes leídos. */
  fraccion: number;
  mensaje: string;
}
