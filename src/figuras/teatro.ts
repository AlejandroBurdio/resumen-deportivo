import * as V from 'three';
import chica from './datos/chica.bin?url';
import chico from './datos/chico.bin?url';
import movimientos from './datos/movimientos.bin?url';
import { CLIPS } from './modelo/biblioteca.js';
import { monta, motor, type Atleta } from './modelo/elenco.js';

export type Quien = 'chico' | 'chica';
export type Reparto = Quien | 'dos';

const TEXTURAS = import.meta.glob<string>('./datos/*.webp', { eager: true, query: '?url', import: 'default' });
/** Las que llevan color; el resto son relieve y brillo. */
const CON_COLOR = new Set(['mc', 'fc', 'h1c', 'h2c', 'oj']);

/** Altura del centro del encuadre y alto que ocupa cada movimiento, en metros. */
const ENCUADRE: Record<string, readonly [number, number]> = {
  andar: [0.93, 2.35],
  senderismo: [1.18, 2.75],
  correr: [0.95, 2.4],
  trail: [1.08, 2.6],
  bici: [0.86, 2.3],
  nadar: [0.5, 1.6],
  remo: [0.62, 1.9],
  raqueta: [0.95, 2.5],
  futbol: [0.9, 2.3],
  esqui: [1.15, 2.7],
  yoga: [0.88, 2.35],
  boxeo: [0.9, 2.3],
  baile: [0.9, 2.3],
  otros: [0.9, 2.2],
  sentadilla: [0.88, 2.25],
  muerto: [0.88, 2.25],
  dominadas: [1.32, 3.1],
  flexiones: [0.5, 1.5],
  comba: [1.04, 2.6],
  jacks: [1.12, 2.75],
  abdominales: [0.5, 1.5],
};
/** Giro y elevación de la cámara, en radianes. */
const ANGULO: Record<string, readonly [number, number]> = {
  nadar: [0.1, 0.3],
  remo: [0.05, 0.16],
  bici: [0.05, 0.14],
  andar: [0.05, 0.14],
  correr: [0.05, 0.14],
  trail: [0.05, 0.14],
  senderismo: [0.05, 0.12],
  esqui: [0.1, 0.16],
  raqueta: [0.1, 0.14],
  futbol: [0.1, 0.14],
  yoga: [0.1, 0.14],
  boxeo: [0.1, 0.12],
  baile: [0.1, 0.16],
  otros: [0.1, 0.1],
  dominadas: [0.5, 0.02],
  flexiones: [0.12, 0.2],
  abdominales: [0.12, 0.2],
};
/** Instante que mejor explica cada movimiento cuando se ve parado. */
const POSE: Record<string, number> = { sentadilla: 1.3, muerto: 1.5, dominadas: 1.6, flexiones: 0.9, abdominales: 1.2, yoga: 3, raqueta: 1.1, futbol: 0.4, remo: 1.4, otros: 3.4 };
const CORTOS = new Set(['sentadilla', 'muerto', 'dominadas', 'flexiones', 'comba', 'jacks', 'abdominales', 'futbol', 'boxeo', 'baile', 'otros']);
const CAMPO = 12 * (Math.PI / 180);

export interface Toma {
  ejercicio: string;
  reparto: Reparto;
  /** Segundos desde el principio. */
  t: number;
  /** Tamaño en píxeles. */
  ancho: number;
  alto: number;
  /** Centro de la figura, de 0 a 1 desde la izquierda y desde arriba. */
  x?: number;
  y?: number;
  /** Parte del ancho y del alto que puede ocupar. */
  cabeAncho?: number;
  cabeAlto?: number;
  /** Giro añadido por la persona. */
  giro?: number;
}

async function descomprime(url: string): Promise<ArrayBuffer> {
  const respuesta = await fetch(url);
  if (!respuesta.ok || !respuesta.body) throw new Error('No se han podido cargar las figuras.');
  return new Response(respuesta.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Cabecera JSON con su longitud delante y, detrás, las mallas en binario. */
async function leeFigura(url: string): Promise<unknown> {
  const todo = await descomprime(url);
  const largo = new DataView(todo).getUint32(0, true);
  const cabecera = JSON.parse(new TextDecoder().decode(new Uint8Array(todo, 4, largo))) as object;
  return { ...cabecera, bin: todo.slice(4 + largo) };
}

async function leeTexturas(): Promise<Record<string, V.Texture>> {
  const cargador = new V.TextureLoader();
  const pares = Object.entries(TEXTURAS).map(async ([ruta, url]) => {
    const nombre = /(\w+)\.webp$/.exec(ruta)?.[1] ?? '';
    const t = await cargador.loadAsync(url);
    t.flipY = false;
    t.wrapS = t.wrapT = V.RepeatWrapping;
    t.anisotropy = 8;
    if (CON_COLOR.has(nombre)) t.colorSpace = V.SRGBColorSpace;
    return [nombre, t] as const;
  });
  return Object.fromEntries(await Promise.all(pares));
}

/** Tarima de halterofilia: madera en el centro, caucho a los lados. */
function tarima(): V.Group {
  const lienzo = document.createElement('canvas');
  lienzo.width = 512;
  lienzo.height = 1024;
  const c = lienzo.getContext('2d');
  if (c) {
    let semilla = 7;
    const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
    c.fillStyle = '#d9ae78';
    c.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = `rgba(${Math.floor(150 + azar() * 60)},${Math.floor(95 + azar() * 40)},45,.18)`;
      c.fillRect(i * 102.4, 0, 102.4, 1024);
      for (let j = 0; j < 46; j++) {
        c.strokeStyle = `rgba(110,66,28,${0.05 + azar() * 0.11})`;
        c.lineWidth = 0.6 + azar() * 1.8;
        const o = i * 102.4 + azar() * 102;
        c.beginPath();
        c.moveTo(o, 0);
        c.bezierCurveTo(o + azar() * 14 - 7, 340, o + azar() * 14 - 7, 680, o + azar() * 8 - 4, 1024);
        c.stroke();
      }
      c.fillStyle = 'rgba(70,40,15,.55)';
      c.fillRect(i * 102.4, 0, 1.6, 1024);
    }
  }
  const veta = new V.CanvasTexture(lienzo);
  veta.colorSpace = V.SRGBColorSpace;
  veta.anisotropy = 8;
  const g = new V.Group();
  const caja = (w: number, x: number, material: V.Material) => {
    const o = new V.Mesh(new V.BoxGeometry(w, 0.05, 2.1), material);
    o.position.set(x, -0.025, 0);
    o.receiveShadow = o.castShadow = true;
    g.add(o);
  };
  const caucho = new V.MeshStandardMaterial({ color: '#232429', roughness: 0.95 });
  caja(1.3, 0, new V.MeshStandardMaterial({ map: veta, roughness: 0.6 }));
  caja(0.64, 0.97, caucho);
  caja(0.64, -0.97, caucho);
  return g;
}

/** La misma luz en todas las escenas; `medio` es la mitad del ancho que recibe sombra. */
export function ilumina(escena: V.Scene, env: V.Texture | null, medio: number): V.DirectionalLight {
  escena.environment = env;
  escena.environmentIntensity = 0.5;
  const sol = new V.DirectionalLight('#fff0dc', 3.3);
  sol.position.set(2.6, 5.4, 4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.bias = -0.00025;
  sol.shadow.normalBias = 0.009;
  sol.shadow.radius = 4;
  Object.assign(sol.shadow.camera, { left: -medio, right: medio, top: medio * 0.85, bottom: -medio * 0.75, near: 0.5, far: 16 });
  const cielo = new V.DirectionalLight('#9cc0ff', 2);
  cielo.position.set(-3, 3.4, -3.2);
  escena.add(sol, sol.target, cielo);
  if (!env) escena.add(new V.HemisphereLight('#fff', '#b8ab94', 2));
  return sol;
}

interface Actor extends Atleta {
  sitio: V.Group;
  tarima: V.Group;
}

/**
 * Un solo contexto WebGL para toda la web: dibuja cada escena en su lienzo
 * oculto y la copia donde haga falta, sea una página o un fotograma del vídeo.
 */
export class Teatro {
  readonly env: V.Texture | null;
  /** Sin tarjeta gráfica: dibujos pequeños, sin sombras y quietos en la página. */
  readonly lento: boolean;
  private readonly lienzo = document.createElement('canvas');
  private readonly re: V.WebGLRenderer;
  private readonly escena = new V.Scene();
  private readonly sol: V.DirectionalLight;
  private readonly camara = new V.PerspectiveCamera(24, 1, 0.1, 60);
  private readonly actores: Record<Quien, Actor>;
  private tamano: [number, number] = [0, 0];

  private constructor(datos: Record<Quien, unknown>, texturas: Record<string, V.Texture>) {
    const { re, env, lento } = motor(this.lienzo);
    this.lento = lento;
    re.setClearColor(0, 0);
    this.re = re;
    this.env = env;
    this.sol = ilumina(this.escena, env, 2.4);
    const suelo = new V.Mesh(new V.CircleGeometry(30, 48), new V.ShadowMaterial({ opacity: 0.22 }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.position.y = -0.06;
    suelo.receiveShadow = true;
    this.escena.add(suelo);
    const actor = (quien: Quien, colores: string[]): Actor => {
      const atleta = monta(datos[quien], texturas, colores);
      const sitio = new V.Group();
      const piso = tarima();
      sitio.add(atleta.g, piso);
      this.escena.add(sitio);
      return { ...atleta, sitio, tarima: piso };
    };
    this.actores = { chico: actor('chico', ['#d8262c', '#1d4fd0']), chica: actor('chica', ['#f3c316', '#22a04a']) };
  }

  /** Falla si el navegador no tiene WebGL 2 o no llegan los ficheros. */
  static async carga(): Promise<Teatro> {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('Este navegador no dibuja en 3D.');
    const [m, f, texturas, clips] = await Promise.all([
      leeFigura(chico),
      leeFigura(chica),
      leeTexturas(),
      descomprime(movimientos),
    ]);
    Object.assign(CLIPS, JSON.parse(new TextDecoder().decode(clips)));
    const teatro = new Teatro({ chico: m, chica: f }, texturas);
    await teatro.prepara(teatro.escena, teatro.camara);
    return teatro;
  }

  /** Compila los materiales sin bloquear la página: la primera vez puede llevar varios segundos. */
  async prepara(escena: V.Scene, camara: V.Camera): Promise<void> {
    await this.re.compileAsync(escena, camara);
  }

  /** Duración de un movimiento completo. */
  dura(ejercicio: string): number {
    return this.actores.chico.EJ[ejercicio]?.T ?? 1;
  }

  /** Saca a un atleta de la escena general para usarlo en otra. */
  presta(quien: Quien, destino: V.Object3D): Atleta {
    const a = this.actores[quien];
    if (a.g.parent !== destino) destino.add(a.g);
    return a;
  }

  /** Dibuja cualquier escena y devuelve el lienzo con ella en la esquina superior izquierda. */
  dibuja(escena: V.Scene, camara: V.PerspectiveCamera, ancho: number, alto: number): HTMLCanvasElement {
    const [w, h] = [Math.max(1, Math.round(ancho)), Math.max(1, Math.round(alto))];
    // Solo crece: cambiar de tamaño en cada escena obligaría a reservar memoria sin parar.
    if (w > this.tamano[0] || h > this.tamano[1]) {
      this.tamano = [Math.max(w, this.tamano[0]), Math.max(h, this.tamano[1])];
      this.re.setSize(this.tamano[0], this.tamano[1], false);
    }
    const y = this.tamano[1] - h;
    this.re.setViewport(0, y, w, h);
    // Limpia también el borde: al copiar escalado se colaba una línea del dibujo anterior.
    this.re.setScissor(0, y - 4, w + 4, h + 4);
    this.re.setScissorTest(true);
    this.re.clear();
    this.re.setScissor(0, y, w, h);
    this.re.render(escena, camara);
    return this.lienzo;
  }

  /** Una o dos figuras haciendo un movimiento, con el fondo transparente. */
  pinta(toma: Toma): HTMLCanvasElement {
    const { reparto, t, ancho, alto, x = 0.5, y = 0.5, cabeAncho = 1, cabeAlto = 1, giro = 0 } = toma;
    const ejercicio = ENCUADRE[toma.ejercicio] ? toma.ejercicio : 'otros';
    const dos = reparto === 'dos';
    const corto = CORTOS.has(ejercicio);
    const separa = corto ? 1.4 : 1.72;
    for (const [i, quien] of (['chico', 'chica'] as const).entries()) {
      const a = this.actores[quien];
      const sale = dos || quien === reparto;
      a.sitio.visible = sale;
      if (!sale) continue;
      if (a.g.parent !== a.sitio) {
        a.sitio.add(a.g);
        a.g.position.set(0, 0, 0);
        a.g.scale.setScalar(1);
      }
      a.sitio.position.x = dos ? (i === 0 ? -separa : separa) : 0;
      // A dúo no van a la vez: cada uno lleva su ritmo.
      a.tarima.visible = !a.pon(t + (dos && i === 1 ? this.dura(ejercicio) * 0.47 : 0), ejercicio).base;
    }
    const medio = dos ? 4.2 : 2.3;
    if (this.sol.shadow.camera.right !== medio) {
      Object.assign(this.sol.shadow.camera, { left: -medio, right: medio, top: medio * 0.85, bottom: -medio * 0.75 });
      this.sol.shadow.camera.updateProjectionMatrix();
    }
    const [centro, altura] = ENCUADRE[ejercicio] ?? [0.9, 2.3];
    const [azimut, eleva] = ANGULO[ejercicio] ?? [0.3, 0.09];
    const anchura = (dos ? separa * 2 : 0) + (corto ? 2.7 : 3.3);
    const razon = ancho / alto;
    const v = Math.tan(CAMPO);
    const d = Math.max(altura / cabeAlto / 2 / v, anchura / cabeAncho / 2 / (v * razon)) + 0.35;
    const a = azimut + giro;
    const c = this.camara;
    c.aspect = razon;
    c.position.set(Math.sin(a) * Math.cos(eleva) * d, centro + Math.sin(eleva) * d, Math.cos(a) * Math.cos(eleva) * d);
    c.lookAt(0, centro, 0);
    desplaza(c, x, y);
    return this.dibuja(this.escena, c, ancho, alto);
  }
}

/** Mueve lo encuadrado a otro punto de la imagen sin deformar la perspectiva. */
export function desplaza(c: V.PerspectiveCamera, x: number, y: number): void {
  c.updateProjectionMatrix();
  c.projectionMatrix.elements[8] = 1 - 2 * x;
  c.projectionMatrix.elements[9] = 2 * y - 1;
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
}

export const pose = (ejercicio: string): number => POSE[ejercicio] ?? 0.3;
