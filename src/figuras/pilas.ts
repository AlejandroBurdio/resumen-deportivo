import * as V from 'three';
import { NOMBRES_MES } from '../formato';
import { desplaza, ilumina, type Quien, type Teatro } from './teatro';

export interface Disco {
  /** 0 = enero. */
  mes: number;
  /** Segundos; da el grosor. */
  duracion: number;
  color: string;
}

const RADIO = 0.46;
const ALTO = 1.55;
const TALLA = 0.5;
/** Lo que queda de un disco que no es del tipo elegido. */
const APAGADO = new V.Color('#f3eee4');

/** Un año de entrenos como doce pilas de discos. */
export class Pilas {
  private readonly escena = new V.Scene();
  private readonly grupo = new V.Group();
  private readonly camara = new V.PerspectiveCamera(24, 1, 0.1, 60);
  private readonly cimas: V.Vector3[] = [];
  private readonly sitio = new V.Vector3();
  private salto = 1;
  private desde = new V.Vector3();
  private mes = -1;
  private readonly discos: V.Mesh[] = [];
  private readonly pares: boolean[] = [];
  private readonly materiales = new Map<string, V.MeshStandardMaterial>();
  private readonly rayo = new V.Raycaster();

  constructor(private readonly teatro: Teatro, discos: readonly Disco[]) {
    ilumina(this.escena, teatro.env, 4.6);
    const suelo = new V.Mesh(new V.CircleGeometry(30, 48), new V.ShadowMaterial({ opacity: 0.2 }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.receiveShadow = true;
    this.escena.add(suelo, this.grupo);
    this.grupo.scale.setScalar(TALLA);

    const totales = Array<number>(12).fill(0);
    for (const d of discos) totales[d.mes] = (totales[d.mes] ?? 0) + d.duracion;
    const escala = ALTO / Math.max(1, ...totales);
    const acero = new V.MeshStandardMaterial({ color: '#d9dce2', metalness: 0.9, roughness: 0.3 });
    const perfil = [[0.07, -0.5], [0.94, -0.5], [1, -0.36], [1, 0.36], [0.94, 0.5], [0.07, 0.5]] as const;
    const disco = new V.LatheGeometry(perfil.map(([x, y]) => new V.Vector2(x * RADIO, y)), 48);

    for (let m = 0; m < 12; m++) {
      const [x, z] = [((m % 6) - 2.5) * 1.12, m < 6 ? -0.75 : 0.75];
      let y = 0;
      let par = false;
      for (const [i, d] of discos.entries()) {
        if (d.mes !== m) continue;
        const grosor = Math.max(0.012, d.duracion * escala);
        par = !par;
        this.pares[i] = par;
        const o = new V.Mesh(disco, this.material(d.color, par, true));
        this.discos[i] = o;
        o.scale.y = grosor * 0.94;
        o.position.set(x, y + grosor / 2, z);
        o.castShadow = o.receiveShadow = true;
        this.escena.add(o);
        y += grosor;
      }
      const poste = new V.Mesh(new V.CylinderGeometry(0.028, 0.028, 0.1 + y, 16), acero);
      poste.position.set(x, (0.06 + y) / 2, z);
      poste.castShadow = true;
      this.escena.add(poste);
      this.cimas.push(new V.Vector3(x, y, z));
      this.escena.add(this.letrero(NOMBRES_MES[m] ?? '', x, z + RADIO + 0.14));
    }
  }

  /** Dos tonos por turnos: así se cuentan los discos aunque sean iguales. */
  private material(color: string, par: boolean, encendido: boolean): V.MeshStandardMaterial {
    const clave = `${color}${par ? 1 : 0}${encendido ? 1 : 0}`;
    let m = this.materiales.get(clave);
    if (!m) {
      m = new V.MeshStandardMaterial({ color, roughness: 0.6 });
      m.color.offsetHSL(0, 0, par ? 0.025 : -0.025);
      if (!encendido) Object.assign(m, { transparent: true, opacity: 0.55 }).color.lerp(APAGADO, 0.82);
      this.materiales.set(clave, m);
    }
    return m;
  }

  /** Color de un disco, si es de los que se miran y si es el elegido, que sobresale de la pila. */
  viste(i: number, color: string, encendido: boolean, elegido: boolean): void {
    const o = this.discos[i];
    if (!o) return;
    o.material = this.material(color, this.pares[i] ?? false, encendido);
    o.scale.x = o.scale.z = elegido ? 1.2 : 1;
  }

  /** Qué disco hay en un punto del lienzo, en fracciones. */
  toca(x: number, y: number): number | null {
    this.rayo.setFromCamera(new V.Vector2(x * 2 - 1, 1 - y * 2), this.camara);
    const o = this.rayo.intersectObjects(this.discos, false)[0]?.object;
    return o ? this.discos.findIndex((d) => d === o) : null;
  }

  private letrero(nombre: string, x: number, z: number): V.Mesh {
    const lienzo = document.createElement('canvas');
    lienzo.width = 512;
    lienzo.height = 96;
    const c = lienzo.getContext('2d');
    if (c) {
      c.font = "expanded 700 62px 'Archivo Variable', system-ui, sans-serif";
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#1b1710';
      c.fillText(nombre.toLowerCase(), 256, 50, 500);
    }
    const textura = new V.CanvasTexture(lienzo);
    textura.colorSpace = V.SRGBColorSpace;
    textura.anisotropy = 8;
    const o = new V.Mesh(new V.PlaneGeometry(1.06, 0.2), new V.MeshBasicMaterial({ map: textura, transparent: true, toneMapped: false, depthWrite: false }));
    o.rotation.x = -Math.PI / 2;
    o.position.set(x, 0.012, z);
    return o;
  }

  pinta(o: { mes: number; t: number; dt: number; quien: Quien; ancho: number; alto: number; giro?: number; x?: number; y?: number; cabeAncho?: number; cabeAlto?: number }): HTMLCanvasElement {
    const cima = this.cimas[o.mes] ?? new V.Vector3();
    if (o.mes !== this.mes) {
      // La primera vez aparece ya arriba; después salta de una pila a otra.
      this.salto = this.mes === -1 || o.dt === 0 ? 1 : 0;
      this.mes = o.mes;
      this.desde.copy(this.sitio);
    }
    this.salto = Math.min(1, this.salto + o.dt / 0.7);
    const k = this.salto;
    this.sitio.lerpVectors(this.desde, cima, k * k * (3 - 2 * k));
    this.sitio.y += Math.sin(Math.PI * k) * 0.9;
    this.grupo.position.copy(this.sitio);
    const atleta = this.teatro.presta(o.quien, this.grupo);
    atleta.g.position.set(0, 0, 0);
    atleta.pon(o.t, 'celebra');

    const razon = o.ancho / o.alto;
    const v = Math.tan(Math.PI / 15);
    const d = Math.max(3.9 / (o.cabeAlto ?? 1) / 2 / v, 7.4 / (o.cabeAncho ?? 1) / 2 / (v * razon));
    const [a, e] = [-0.16 + (o.giro ?? 0), 0.5];
    const c = this.camara;
    c.aspect = razon;
    c.far = 90;
    c.position.set(Math.sin(a) * Math.cos(e) * d, 0.75 + Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d);
    c.lookAt(0, 0.75, 0);
    desplaza(c, o.x ?? 0.5, o.y ?? 0.5);
    return this.teatro.dibuja(this.escena, c, o.ancho, o.alto);
  }
}
