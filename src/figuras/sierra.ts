import * as V from 'three';
import { NOMBRES_MES } from '../formato';
import { pendiente } from './modelo/aire.js';
import { suaviza } from './suaviza';
import { desplaza, ilumina, type Quien, type Teatro } from './teatro';

/** Ancho de un día y tamaño de quien anda, en metros de la escena. */
const PASO = 0.3;
const TALLA = 0.5;
const COLUMNAS = 365 + 62;
const ORILLA = -30 * PASO;
const FILAS = [-13, -7, -4.2, -3.1, -2.3, -1.6, -1, -0.5, -0.22, 0.22, 0.5, 0.9, 1.35, 1.8, 2.3, 3.1, 5.4];

/** Cielo y campo a lo largo del año: día, color del cielo, color del suelo. */
const ESTACIONES: readonly (readonly [number, string, string])[] = [
  [0, '#9fb6e0', '#6d8f74'],
  [60, '#9ccbe8', '#6ea25a'],
  [105, '#86cfe4', '#57ab4e'],
  [165, '#7cc8f0', '#8fb04a'],
  [215, '#86c5ee', '#c7ab4b'],
  [262, '#f2b480', '#cf7f35'],
  [305, '#e2a392', '#a8693c'],
  [345, '#a5b4e0', '#6d8f74'],
  [366, '#9fb6e0', '#6d8f74'],
];

const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ruido = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const v = (x: number, y: number, z: number) => new V.Vector3(x, y, z);

function color(dia: number, j: 1 | 2): V.Color {
  const i = Math.max(1, ESTACIONES.findIndex((e, k) => k > 0 && e[0] >= dia));
  const [a, b] = [ESTACIONES[i - 1], ESTACIONES[i]];
  if (!a || !b) return new V.Color('#7cc8f0');
  return new V.Color(a[j]).lerp(new V.Color(b[j]), limita((dia - a[0]) / (b[0] - a[0]), 0, 1));
}

/** El año andando, como una sierra: sube donde más se anduvo. */
export class Sierra {
  private readonly escena = new V.Scene();
  private readonly tierra = new V.Group();
  private readonly grupo = new V.Group();
  private readonly camara = new V.PerspectiveCamera(24, 1, 0.1, 60);
  private readonly cielo = new V.Color();
  private readonly nombres: V.Mesh<V.PlaneGeometry, V.MeshBasicMaterial>[] = [];
  private readonly alturas: number[];
  private fase = 0;
  private ojo: number | null = null;
  /** Día del año en el que está la figura, con decimales. */
  dia: number;

  constructor(private readonly teatro: Teatro, horas: readonly number[]) {
    const suaves = suaviza(horas);
    const maximo = Math.max(1e-6, ...suaves);
    const minimo = Math.min(...suaves) * 0.75;
    this.alturas = suaves.map((h) => 2.75 * ((h - minimo) / Math.max(1e-6, maximo - minimo)) ** 1.7);
    this.dia = Math.max(4, suaves.indexOf(Math.max(...suaves)) - 14);
    ilumina(this.escena, teatro.env, 5);
    this.escena.background = this.cielo;
    this.escena.add(this.tierra, this.grupo);
    this.grupo.scale.setScalar(TALLA);
    this.grupo.rotation.y = Math.PI / 2;
    this.levanta(horas);
  }

  get dias(): number {
    return this.alturas.length;
  }

  private altura(x: number): number {
    const d = limita(x / PASO, 0, this.dias - 1.001);
    const k = Math.floor(d);
    const f = d - k;
    const a = this.alturas[k] ?? 0;
    return 0.45 + a + ((this.alturas[k + 1] ?? a) - a) * f * f * (3 - 2 * f) + 0.05 * Math.sin(x * 3.1) + 0.03 * Math.sin(x * 6.7);
  }

  private cota(c: number, r: number): number {
    const z = FILAS[r] ?? 0;
    const lejos = Math.abs(z) > 0.3;
    const n = lejos ? ruido(c, r) - 0.5 : 0;
    const cae = (1 - limita((Math.abs(z) - 0.22) / (z < 0 ? 3 : 2.2), 0, 1)) ** 1.35;
    return Math.max(0, this.altura(ORILLA + c * PASO) * cae * (1 + n * 0.5) + (Math.abs(z) > 3 ? n * 0.1 : 0));
  }

  private levanta(horas: readonly number[]): void {
    const puntos: number[] = [];
    const tonos: number[] = [];
    const vertice = (c: number, r: number): [number, number, number] => {
      const z = FILAS[r] ?? 0;
      return [ORILLA + c * PASO + (Math.abs(z) > 0.3 ? (ruido(r, c) - 0.5) * 0.22 : 0), this.cota(c, r), z];
    };
    const nieve = new V.Color('#ffffff');
    const roca = new V.Color('#8d8492');
    const senda = new V.Color('#ecd3a0');
    for (let c = 0; c < COLUMNAS; c++) {
      for (let r = 0; r < FILAS.length - 1; r++) {
        const [a, b, d, e] = [vertice(c, r), vertice(c, r + 1), vertice(c + 1, r), vertice(c + 1, r + 1)];
        for (const t of [[a, b, d], [d, b, e]] as const) {
          const y = (t[0][1] + t[1][1] + t[2][1]) / 3;
          const dia = (t[0][0] + t[2][0]) / 2 / PASO;
          const tono = color(limita(dia, 0, 365), 2).multiplyScalar(0.9 + 0.2 * ruido(c + 0.5, r));
          if (r === 8) tono.copy(senda);
          else if ((dia < 82 || dia > 322) && y > 1 + ruido(c, r) * 0.35) tono.copy(nieve);
          else if (y > 1.75) tono.lerp(roca, 0.85);
          for (const p of t) {
            puntos.push(...p);
            tonos.push(tono.r, tono.g, tono.b);
          }
        }
      }
    }
    const g = new V.BufferGeometry();
    g.setAttribute('position', new V.Float32BufferAttribute(puntos, 3));
    g.setAttribute('color', new V.Float32BufferAttribute(tonos, 3));
    g.computeVertexNormals();
    const suelo = new V.Mesh(g, new V.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
    suelo.receiveShadow = suelo.castShadow = true;
    suelo.frustumCulled = false;
    this.tierra.add(suelo);
    this.planta();
    this.decora();

    // Banderas: los doce días que más se anduvo.
    const palo = new V.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
    const tela = new V.MeshStandardMaterial({ color: '#e5372c', roughness: 0.7, side: V.DoubleSide });
    const forma = new V.Shape([new V.Vector2(0, 0), new V.Vector2(0.42, -0.13), new V.Vector2(0, -0.27)]);
    const mejores = horas
      .map((h, i) => [h, i] as const)
      .filter(([h]) => h > 0)
      .sort((a, b) => b[0] - a[0])
      .slice(0, 12);
    for (const [, i] of mejores) {
      const x = i * PASO;
      const y = this.altura(x);
      const asta = new V.Mesh(new V.CylinderGeometry(0.018, 0.018, 1.05, 8), palo);
      asta.position.set(x, y + 0.45, -0.36);
      const pano = new V.Mesh(new V.ExtrudeGeometry(forma, { depth: 0.015, bevelEnabled: false }), tela);
      pano.position.set(x, y + 0.96, -0.36);
      asta.castShadow = pano.castShadow = true;
      this.tierra.add(asta, pano);
    }
  }

  private planta(): void {
    const n = 420;
    const copa = new V.InstancedMesh(new V.ConeGeometry(0.17, 0.5, 7), new V.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), n);
    const tronco = new V.InstancedMesh(new V.CylinderGeometry(0.025, 0.03, 0.16, 6), new V.MeshStandardMaterial({ color: '#5b3a26' }), n);
    const m = new V.Matrix4();
    const recto = new V.Quaternion();
    for (let i = 0; i < n; i++) {
      const c = Math.floor(ruido(i, 1) * COLUMNAS);
      const r = ruido(i, 2) < 0.62 ? 12 + Math.floor(ruido(i, 3) * 4) : 1 + Math.floor(ruido(i, 3) * 3);
      const x = ORILLA + c * PASO;
      const z = (FILAS[r] ?? 0) + (ruido(i, 4) - 0.5) * 0.3;
      const y = this.cota(c, r);
      const k = 0.6 + ruido(i, 5) * 0.7;
      const dia = x / PASO;
      const tonos = dia > 255 && dia < 325 && ruido(i, 6) < 0.7 ? ['#e0702a', '#c9482b', '#e5a62f'] : ['#2f7a4a', '#256b45', '#3c8a4e'];
      copa.setMatrixAt(i, m.compose(v(x, y + 0.34 * k, z), recto, v(k, k, k)));
      tronco.setMatrixAt(i, m.compose(v(x, y + 0.05, z), recto, v(k, k, k)));
      copa.setColorAt(i, new V.Color(tonos[i % 3]));
    }
    copa.castShadow = true;
    copa.frustumCulled = tronco.frustumCulled = false;
    this.tierra.add(copa, tronco);
  }

  private decora(): void {
    NOMBRES_MES.forEach((nombre, i) => {
      const lienzo = document.createElement('canvas');
      lienzo.width = 1536;
      lienzo.height = 320;
      const c = lienzo.getContext('2d');
      if (c) {
        c.font = "expanded 800 230px 'Archivo Variable', system-ui, sans-serif";
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#fff';
        c.fillText(nombre.toLowerCase(), 768, 160, 1500);
      }
      const textura = new V.CanvasTexture(lienzo);
      textura.colorSpace = V.SRGBColorSpace;
      textura.anisotropy = 8;
      const cartel = new V.Mesh(new V.PlaneGeometry(8.2, 1.71), new V.MeshBasicMaterial({ map: textura, transparent: true, toneMapped: false }));
      cartel.position.set((i + 0.5) * (this.dias / 12) * PASO, 3.5, -5.6);
      this.nombres.push(cartel);
      this.tierra.add(cartel);
    });
    const nube = new V.MeshStandardMaterial({ color: '#fff', roughness: 1, emissive: '#fff', emissiveIntensity: 0.25, transparent: true, opacity: 0.42 });
    for (let i = 0; i < 26; i++) {
      const grupo = new V.Group();
      for (let j = 0; j < 4; j++) {
        const o = new V.Mesh(new V.IcosahedronGeometry(0.3 + ruido(i, j) * 0.28, 1), nube);
        o.position.set((j - 1.5) * 0.42, ruido(j, i) * 0.16, 0);
        o.scale.y = 0.7;
        grupo.add(o);
      }
      grupo.position.set(i * 4.6 - 4, 4.7 + ruido(i, 9) * 0.7, -7.5 - ruido(i, 8) * 2);
      this.tierra.add(grupo);
    }
    const ladera = new V.MeshStandardMaterial({ color: '#8fa3c4', flatShading: true, roughness: 1 });
    const cumbre = new V.MeshStandardMaterial({ color: '#dfe8f8', flatShading: true, roughness: 1 });
    for (let i = 0; i < 46; i++) {
      const h = 1.7 + ruido(i, 21) * 1.5;
      const radio = 2.1 + ruido(i, 22) * 1.3;
      const [x, z] = [i * 2.75 - 8, -11.5 - ruido(i, 23) * 3];
      const monte = new V.Mesh(new V.ConeGeometry(radio, h, 6), ladera);
      const pico = new V.Mesh(new V.ConeGeometry(radio * 0.34, h * 0.34, 6), cumbre);
      monte.position.set(x, h / 2 - 0.1, z);
      pico.position.set(x, h * 0.83 - 0.09, z + 0.03);
      pico.scale.setScalar(1.04);
      monte.rotation.y = pico.rotation.y = ruido(i, 24) * 3;
      this.tierra.add(monte, pico);
    }
  }

  /** Coloca a quien anda en un día; `dt` son los segundos desde la imagen anterior. */
  pinta(o: { dia: number; dt: number; quien: Quien; ancho: number; alto: number; x?: number; /** Para el vídeo: el resultado depende solo del día. */ fijo?: boolean }): HTMLCanvasElement {
    const nuevo = limita(o.dia, 0, this.dias - 1);
    const avanza = (nuevo - this.dia) * PASO;
    this.dia = nuevo;
    const x = nuevo * PASO;
    const y = this.altura(x);
    const delante = 0.28 * TALLA;
    pendiente.valor = Math.atan((this.altura(x + delante) - this.altura(x - delante)) / (2 * delante));
    const atleta = this.teatro.presta(o.quien, this.grupo);
    atleta.g.position.set(0, 0, 0);
    // A paso normal el pie no resbala; recorriendo el año deprisa se limita la zancada.
    if (o.fijo) this.fase = x / TALLA / 1.16;
    else this.fase += limita(avanza / TALLA / 1.16, -o.dt * 2.2, o.dt * 2.2);
    atleta.pon(this.fase, 'sierra');
    this.grupo.position.y = y;
    this.tierra.position.x = -x;
    this.cielo.copy(color(nuevo, 1));
    this.ojo = this.ojo === null || o.dt === 0 ? y : this.ojo + (y - this.ojo) * (1 - Math.exp(-o.dt * 2.5));

    if (o.fijo) this.ojo = [-3, -2, -1, 0, 1, 2, 3].reduce((s, k) => s + this.altura(x + k * PASO), 0) / 7;

    const razon = o.ancho / o.alto;
    const estrecho = razon < 1;
    const centro = this.ojo * 0.8 + 0.85;
    for (const n of this.nombres) {
      const lejos = n.position.x - x;
      n.scale.setScalar(estrecho ? 0.55 : 1);
      // Acompaña a la cámara para no salirse por arriba ni pisar el texto.
      n.position.y = centro + (estrecho ? 1.3 : 1.7);
      // En pantallas anchas, el nombre se apaga antes de llegar al titular.
      n.material.opacity = estrecho ? 1 : limita((lejos + 2.6) / 1.5, 0, 1);
    }
    const d = estrecho ? 8.2 : 8.8;
    const c = this.camara;
    c.aspect = razon;
    c.position.set(-Math.sin(0.1) * d, centro + Math.sin(0.15) * d, Math.cos(0.15) * d);
    c.lookAt(0, centro, 0);
    desplaza(c, o.x ?? 0.5, estrecho ? 0.62 : 0.56);
    return this.teatro.dibuja(this.escena, c, o.ancho, o.alto);
  }
}
