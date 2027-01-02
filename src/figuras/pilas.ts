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
    const materiales = new Map<string, V.MeshStandardMaterial>();
    const perfil = [[0.07, -0.5], [0.94, -0.5], [1, -0.36], [1, 0.36], [0.94, 0.5], [0.07, 0.5]] as const;
    const disco = new V.LatheGeometry(perfil.map(([x, y]) => new V.Vector2(x * RADIO, y)), 48);

    for (let m = 0; m < 12; m++) {
      const [x, z] = [((m % 6) - 2.5) * 1.12, m < 6 ? -0.75 : 0.75];
      let y = 0;
      for (const d of discos.filter((q) => q.mes === m)) {
        const grosor = Math.max(0.012, d.duracion * escala);
        let material = materiales.get(d.color);
        if (!material) {
          material = new V.MeshStandardMaterial({ color: d.color, roughness: 0.6 });
          materiales.set(d.color, material);
        }
        const o = new V.Mesh(disco, material);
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
