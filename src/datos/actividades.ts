import { clasifica } from './deportes';
import { diaDe, leeFecha } from './fechas';
import { esRegistro, noNegativo, positivo, registros, texto, type Registro } from './lectura';
import type { Actividad } from './modelo';
import { cmAMetros, kjAKcal, msASegundos, velocidadAMs, velocidadCuadra } from './unidades';

const CLAVE = 'summarizedActivitiesExport';

/** Acepta [{ summarizedActivitiesExport: [...] }], el objeto suelto o la lista directa. */
export function extraeActividades(json: unknown): Registro[] {
  const bloques = Array.isArray(json) ? registros(json) : esRegistro(json) ? [json] : [];
  return bloques.flatMap((b) => (CLAVE in b ? registros(b[CLAVE]) : 'activityId' in b ? [b] : []));
}

function convierte(valor: number | null, conversion: (v: number) => number): number | null {
  return valor === null ? null : conversion(valor);
}

function leeZonas(r: Registro): number[] | null {
  const zonas: number[] = [];
  for (let i = 0; i <= 6; i++) zonas.push(convierte(noNegativo(r[`hrTimeInZone_${i}`]), msASegundos) ?? 0);
  return zonas.some((z) => z > 0) ? zonas : null;
}

/** Devuelve null si no hay identificador o fecha: sin ellos no se puede situar. */
export function normalizaActividad(r: Registro): Actividad | null {
  const id = texto(r.activityId);
  const inicioUtc = leeFecha(r.startTimeGmt) ?? leeFecha(r.beginTimestamp);
  const inicioLocal = leeFecha(r.startTimeLocal) ?? inicioUtc;
  if (id === null || inicioLocal === null) return null;

  const tipo = texto(esRegistro(r.activityType) ? r.activityType.typeKey : r.activityType);
  const distancia = convierte(positivo(r.distance), cmAMetros);
  const duracion = convierte(positivo(r.duration), msASegundos);
  const velocidadMedia = convierte(positivo(r.avgSpeed), velocidadAMs);
  const zancadas = positivo(r.avgRunCadence);
  return {
    id,
    nombre: texto(r.name) ?? texto(r.activityName),
    tipo,
    deporte: clasifica(tipo),
    inicioUtc,
    inicioLocal,
    dia: diaDe(inicioLocal),
    distancia,
    duracion,
    movimiento: convierte(positivo(r.movingDuration), msASegundos),
    transcurrido: convierte(positivo(r.elapsedDuration), msASegundos),
    subida: convierte(noNegativo(r.elevationGain), cmAMetros),
    bajada: convierte(noNegativo(r.elevationLoss), cmAMetros),
    velocidadMedia,
    velocidadMaxima: convierte(positivo(r.maxSpeed), velocidadAMs),
    pulsoMedio: positivo(r.avgHr),
    pulsoMaximo: positivo(r.maxHr),
    kcal: convierte(positivo(r.calories), kjAKcal),
    cadencia: positivo(r.avgDoubleCadence) ?? (zancadas === null ? null : zancadas * 2),
    pasos: positivo(r.steps),
    zonas: leeZonas(r),
    velocidadCuadra: velocidadCuadra(distancia, duracion, velocidadMedia),
    original: r,
  };
}

export function reuneActividades(crudas: readonly Registro[]): { actividades: Actividad[]; avisos: string[] } {
  const porId = new Map<string, Actividad>();
  let ilegibles = 0;
  let sinHoraLocal = 0;
  for (const cruda of crudas) {
    const actividad = normalizaActividad(cruda);
    if (!actividad) {
      ilegibles++;
      continue;
    }
    if (porId.has(actividad.id)) continue;
    if (leeFecha(cruda.startTimeLocal) === null) sinHoraLocal++;
    porId.set(actividad.id, actividad);
  }
  const actividades = [...porId.values()].sort((a, b) => a.inicioLocal - b.inicioLocal);

  const avisos: string[] = [];
  const descuadradas = actividades.filter((a) => a.velocidadCuadra === false).length;
  const comprobadas = actividades.filter((a) => a.velocidadCuadra !== null).length;
  if (ilegibles > 0) avisos.push(`Actividades omitidas por no tener identificador o fecha: ${ilegibles}.`);
  if (sinHoraLocal > 0) {
    avisos.push(`Actividades sin hora local, agrupadas según la hora UTC: ${sinHoraLocal}.`);
  }
  if (descuadradas > 0) {
    avisos.push(
      `En ${descuadradas} de ${comprobadas} actividades la velocidad media no cuadra con distancia y duración.` +
        (descuadradas > comprobadas / 2 ? ' Es posible que Garmin haya cambiado las unidades.' : ''),
    );
  }
  return { actividades, avisos };
}

