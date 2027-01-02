/*
 * Qué figura sale con cada deporte o ejercicio que puede traer un reloj. Lo que
 * no tiene figura propia sale con la neutra y su nombre: nunca con otro deporte.
 */

/** indoorCycling, INDOOR_CYCLING e indoor_cycling son lo mismo. */
const normaliza = (s: string | null) => (s ?? '').replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();

const DEPORTES: readonly (readonly [RegExp, string])[] = [
  [/transition|swim_run|trucker|wheelchair|hand_?cycl|motor|e?sport$|gaming|water_?ski|wake|kite|wind_?surf|indoor_?ski|grinding|rc_drone/, 'otros'],
  [/trail_?run|ultra|obstacle|adventure|^trail$/, 'trail'],
  [/swim|snorkel|open_?water/, 'nadar'],
  [/hik|mountaineer|ruck|snow_?shoe|stair|floor_?climb|expedition/, 'senderismo'],
  [/walk/, 'andar'],
  [/cycl|bik|bmx|virtual_ride|^(spin(ning)?|road|mountain|downhill|recumbent)$/, 'bici'],
  [/run|treadmill|^track$/, 'correr'],
  [/rowing|kayak|canoe|paddling|paddle_?board|^row$/, 'remo'],
  [/tennis|padel|pickle|squash|badminton|racquet|racket|platform/, 'raqueta'],
  [/soccer|futsal/, 'futbol'],
  [/ski/, 'esqui'],
  [/yoga|pilates|mobility|flexib|stretch|breath|meditat/, 'yoga'],
  [/box|martial|mma/, 'boxeo'],
  [/danc|zumba/, 'baile'],
  [/jump_?rope/, 'comba'],
  [/hiit|amrap|emom|tabata|crossfit/, 'hiit'],
  [/strength/, 'fuerza'],
  [/cardio|training|fitness/, 'jacks'],
];

export const figuraDe = (tipo: string | null): string => DEPORTES.find(([r]) => r.test(normaliza(tipo)))?.[1] ?? 'otros';

/** Fuerza y HIIT son grupos de ejercicios: cuando hay que enseñar uno solo, sale este. */
const GESTOS: Record<string, string> = { fuerza: 'sentadilla', hiit: 'comba' };
export const gestoDe = (figura: string): string => GESTOS[figura] ?? figura;

interface Ejercicio {
  nombre: string;
  figura: string;
  /** La figura hace algo parecido, no ese ejercicio exacto. */
  parecido: boolean;
}

/** Categorías del SDK de FIT: nombre y movimiento que las representa. Con ~, solo se parece. */
const EJERCICIOS: Record<string, readonly [string, string]> = {
  squat: ['Sentadilla', 'sentadilla'],
  lunge: ['Zancadas', '~sentadilla'],
  deadlift: ['Peso muerto', 'muerto'],
  hip_raise: ['Elevación de cadera', '~muerto'],
  hip_swing: ['Kettlebell swing', '~muerto'],
  hyperextension: ['Hiperextensiones', '~muerto'],
  olympic_lift: ['Halterofilia', '~muerto'],
  row: ['Remo con barra', '~muerto'],
  carry: ['Paseo del granjero', '~muerto'],
  shrug: ['Encogimientos', '~muerto'],
  pull_up: ['Dominadas', 'dominadas'],
  suspension: ['Suspensión', '~dominadas'],
  push_up: ['Flexiones', 'flexiones'],
  bench_press: ['Press de banca', '~flexiones'],
  flye: ['Aperturas', '~flexiones'],
  plank: ['Plancha', '~flexiones'],
  triceps_extension: ['Tríceps', '~flexiones'],
  jump_rope: ['Comba', 'comba'],
  jumping_jacks: ['Jumping jacks', 'jacks'],
  cardio: ['Cardio', 'jacks'],
  warm_up: ['Calentamiento', 'jacks'],
  total_body: ['Cuerpo entero', '~jacks'],
  plyo: ['Saltos', '~jacks'],
  battle_rope: ['Cuerdas de batalla', '~jacks'],
  ladder: ['Escalera de agilidad', '~jacks'],
  sit_up: ['Abdominales', 'abdominales'],
  crunch: ['Crunch', 'abdominales'],
  core: ['Core', 'abdominales'],
  leg_raise: ['Elevación de piernas', '~abdominales'],
  chop: ['Leñador', '~abdominales'],
  hip_stability: ['Estabilidad de cadera', '~abdominales'],
  curl: ['Curl de bíceps', 'otros'],
  calf_raise: ['Gemelos', 'otros'],
  lateral_raise: ['Elevación lateral', 'otros'],
  leg_curl: ['Curl femoral', 'otros'],
  shoulder_press: ['Press de hombro', 'otros'],
  shoulder_stability: ['Estabilidad de hombro', 'otros'],
  banded_exercises: ['Con gomas', 'otros'],
  sandbag: ['Saco', 'otros'],
  sled: ['Trineo', 'otros'],
  sledge_hammer: ['Mazo', 'otros'],
  tire: ['Rueda', 'otros'],
  elliptical: ['Elíptica', 'otros'],
  run: ['Correr', 'correr'],
  run_indoor: ['Correr en cinta', 'correr'],
  bike: ['Bici', 'bici'],
  indoor_bike: ['Bici estática', 'bici'],
  bike_outdoor: ['Bici', 'bici'],
  indoor_row: ['Remo', 'remo'],
  floor_climb: ['Escaleras', 'senderismo'],
  stair_stepper: ['Escaladora', 'senderismo'],
  pose: ['Posturas', 'yoga'],
  move: ['Movilidad', 'yoga'],
};

/** null si el reloj no supo qué era. El subtipo manda cuando es más concreto. */
export function ejercicioDe(categoria: string | null, subcategoria: string | null): (Ejercicio & { clave: string }) | null {
  for (const nombre of [subcategoria, categoria]) {
    const clave = normaliza(nombre);
    const hallado = EJERCICIOS[clave];
    if (hallado) return { clave, nombre: hallado[0], figura: hallado[1].replace('~', ''), parecido: hallado[1].startsWith('~') };
  }
  const clave = normaliza(categoria);
  if (clave === '' || clave === 'unknown' || clave === 'custom' || clave === 'cardio_sensors') return null;
  return { clave, nombre: legible(clave), figura: 'otros', parecido: false };
}

/** "rock_climbing" → "Rock climbing": el texto original, solo que legible. */
export function legible(clave: string): string {
  const t = normaliza(clave).replaceAll('_', ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const TIPOS: readonly (readonly [RegExp, string])[] = [
  [/padel/, 'Pádel'],
  [/pickle/, 'Pickleball'],
  [/badminton/, 'Bádminton'],
  [/squash/, 'Squash'],
  [/table_tennis/, 'Tenis de mesa'],
  [/tennis/, 'Tenis'],
  [/soccer/, 'Fútbol'],
  [/basketball/, 'Baloncesto'],
  [/volleyball/, 'Voleibol'],
  [/golf/, 'Golf'],
  [/surf/, 'Surf'],
  [/climb|boulder/, 'Escalada'],
  [/kayak/, 'Kayak'],
  [/paddle_?board/, 'Paddle surf'],
  [/rowing/, 'Remo'],
  [/cross_country_ski|skate_ski/, 'Esquí de fondo'],
  [/snowboard/, 'Snowboard'],
  [/ski/, 'Esquí'],
  [/skat/, 'Patinaje'],
  [/snow_?shoe/, 'Raquetas de nieve'],
  [/danc/, 'Baile'],
  [/box/, 'Boxeo'],
  [/martial|mma/, 'Artes marciales'],
  [/horse/, 'Equitación'],
  [/multi_?sport|triathlon/, 'Multideporte'],
  [/breath/, 'Respiración'],
  [/meditat/, 'Meditación'],
  [/yoga/, 'Yoga'],
  [/pilates/, 'Pilates'],
  [/elliptical/, 'Elíptica'],
  [/stair/, 'Escaleras'],
  [/cardio/, 'Cardio'],
  [/fitness_equipment/, 'Máquinas de gimnasio'],
  [/^other$|^$|generic|uncategorized/, 'Otras actividades'],
];

/** Nombre en español de un tipo de actividad; si no se conoce, el suyo. */
export const nombreTipo = (tipo: string | null): string => {
  const t = normaliza(tipo);
  return TIPOS.find(([r]) => r.test(t))?.[1] ?? legible(t);
};
