import { DEPORTES, type ClaveDeporte } from '../datos/deportes';
import { DIAS_SEMANA, MESES, NOMBRES_MES, con, num } from '../formato';
import { escenaEn, type Escena, type Guion } from './guion';

/*
 * Composición del vídeo. Cada fotograma depende solo del guion y del instante:
 * sirve igual para la vista previa, para saltar a cualquier punto y para exportar.
 */

const TINTA = '#0d1314';
const PAPEL = '#eef3f1';
/** Los colores de cada deporte en modo oscuro; llevan texto en tinta. */
const DEPORTE: Record<ClaveDeporte, string> = {
  natacion: '#338ced',
  carrera: '#f47230',
  ciclismo: '#00b894',
  senderismo: '#f2a600',
  trail: '#ee7fac',
  paseo: '#2fbf43',
  fuerza: '#9887ef',
  otros: '#9dabac',
};

interface Lienzo {
  c: CanvasRenderingContext2D;
  /** Tamaño en unidades de diseño; el lado corto siempre mide 1080. */
  w: number;
  h: number;
}

const limita = (x: number) => Math.min(1, Math.max(0, x));
/** Avance suavizado de algo que empieza en `desde` y dura `dura` segundos. */
const entra = (t: number, desde: number, dura: number) => 1 - (1 - limita((t - desde) / dura)) ** 3;

interface Texto {
  tam: number;
  color: string;
  peso?: number;
  ancho?: boolean;
  alinea?: CanvasTextAlign;
  /** Ancho disponible: si no cabe, se reduce. */
  max?: number;
  alfa?: number;
}

/** Escribe y devuelve el ancho ocupado. */
function texto({ c }: Lienzo, t: string, x: number, y: number, o: Texto): number {
  const fuente = (tam: number) =>
    `${o.ancho ? 'expanded ' : ''}${o.peso ?? 600} ${tam}px 'Archivo Variable', system-ui, sans-serif`;
  c.font = fuente(o.tam);
  let ancho = c.measureText(t).width;
  if (o.max !== undefined && ancho > o.max) {
    c.font = fuente((o.tam * o.max) / ancho);
    ancho = o.max;
  }
  c.textAlign = o.alinea ?? 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = o.color;
  c.globalAlpha = o.alfa ?? 1;
  c.fillText(t, x, y);
  c.globalAlpha = 1;
  return ancho;
}

function caja({ c }: Lienzo, x: number, y: number, w: number, h: number, r: number, color: string): void {
  if (w <= 0 || h <= 0) return;
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  c.fill();
}

/** La esfera del año, con las marcas que ya han aparecido. */
function esfera({ c }: Lienzo, g: Guion, x: number, y: number, radio: number, p: number): void {
  const interior = radio * 0.66;
  const largo = radio * 0.32;
  c.lineCap = 'round';
  c.lineWidth = radio * 0.006;
  c.strokeStyle = '#4a5a5e';
  const bisiesto = new Date(Date.UTC(g.anio, 1, 29)).getUTCMonth() === 1;
  const dias = bisiesto ? 366 : 365;
  c.beginPath();
  for (let i = 0; i < dias; i++) {
    const a = ((i + 0.5) / dias) * 2 * Math.PI - Math.PI / 2;
    c.moveTo(x + Math.cos(a) * interior, y + Math.sin(a) * interior);
    c.lineTo(x + Math.cos(a) * (interior + radio * 0.015), y + Math.sin(a) * (interior + radio * 0.015));
  }
  c.stroke();
  c.lineWidth = Math.max(2, radio * 0.0125);
  for (const m of g.marcas) {
    // La marca crece justo después de que pase la aguja.
    const crece = 1 - (1 - limita((p * 1.12 - m.fraccion) / 0.12)) ** 3;
    if (crece <= 0) continue;
    const a = m.fraccion * 2 * Math.PI - Math.PI / 2;
    const hasta = interior + largo * m.largo * crece;
    c.strokeStyle = DEPORTE[m.deporte];
    c.beginPath();
    c.moveTo(x + Math.cos(a) * interior, y + Math.sin(a) * interior);
    c.lineTo(x + Math.cos(a) * hasta, y + Math.sin(a) * hasta);
    c.stroke();
  }
}

const MARGEN = 84;

/** Franja útil: en vertical se dejan libres los extremos que tapan las redes. */
function zona({ w, h }: Lienzo) {
  const arriba = h > w ? 250 : 84;
  return { x: MARGEN, arriba, abajo: h - (h > w ? 300 : 110), ancho: w - MARGEN * 2 };
}

function pinta(l: Lienzo, g: Guion, e: Escena, t: number): void {
  const { c, w, h } = l;
  const z = zona(l);
  const fondo = FONDO(g, e);
  const claro = fondo !== TINTA;
  const tinta = claro ? TINTA : PAPEL;
  c.fillStyle = fondo;
  c.fillRect(0, 0, w, h);
  const titulo = (s: string) => {
    const p = entra(t, 0.25, 0.5);
    texto(l, s, z.x, z.arriba + 50 - (1 - p) * 30, { tam: 52, color: tinta, peso: 650, max: z.ancho, alfa: p });
  };

  switch (e.clave) {
    case 'portada': {
      const radio = Math.min(w, h) * (h > w ? 0.46 : 0.43);
      esfera(l, g, w / 2, h / 2, radio, entra(t, 0.1, 2.6));
      const p = entra(t, 0.3, 0.7);
      const max = radio * 1.1;
      texto(l, g.titular, w / 2, h / 2 - 90, { tam: 54, color: PAPEL, alinea: 'center', max, alfa: p });
      texto(l, String(g.anio), w / 2, h / 2 + 90, { tam: 200, color: PAPEL, peso: 800, ancho: true, alinea: 'center', max, alfa: p });
      break;
    }
    case 'horas': {
      titulo('Te has movido durante');
      const p = entra(t, 0.3, 1.6);
      const y = z.arriba + 330;
      texto(l, num(Math.round(e.horas * p)), z.x - 8, y, { tam: 320, color: tinta, peso: 850, ancho: true, max: z.ancho });
      texto(l, 'horas', z.x, y + 90, { tam: 76, color: tinta, peso: 700 });
      if (e.nota) texto(l, `${e.nota} sin parar`, z.x, y + 165, { tam: 44, color: tinta, max: z.ancho, alfa: entra(t, 1.5, 0.5) });
      // Un punto por hora.
      const n = Math.round(e.horas);
      const desde = y + 220;
      const alto = z.abajo - desde;
      const lado = Math.min(64, Math.sqrt((z.ancho * alto) / n));
      const columnas = Math.max(1, Math.floor(z.ancho / lado));
      const paso = z.ancho / columnas;
      const filas = Math.ceil(n / columnas);
      const pasoY = Math.min(paso, alto / filas);
      c.fillStyle = tinta;
      for (let i = 0; i < n; i++) {
        const q = limita(p * 1.15 * n - i);
        if (q <= 0) break;
        c.beginPath();
        c.arc(z.x + ((i % columnas) + 0.5) * paso, desde + (Math.floor(i / columnas) + 0.5) * pasoY, Math.min(paso, pasoY) * 0.32 * q, 0, 7);
        c.fill();
      }
      break;
    }
    case 'km': {
      titulo('Has recorrido');
      const p = entra(t, 0.3, 2);
      const y = z.arriba + 330;
      texto(l, num(Math.round(e.km * p)), z.x - 8, y, { tam: 320, color: tinta, peso: 850, ancho: true, max: z.ancho });
      texto(l, 'kilómetros', z.x, y + 90, { tam: 76, color: tinta, peso: 700 });
      const notas = e.notas.map((n, i) => (i === 0 && e.maratones > 0 ? `Como ${n}` : n));
      notas.forEach((n, i) => {
        texto(l, n, z.x, y + 165 + i * 58, { tam: 44, color: tinta, max: z.ancho, alfa: entra(t, 1.5 + i * 0.3, 0.5) });
      });
      // Un camino en zigzag con una señal por maratón.
      const desde = y + 200 + notas.length * 58;
      const color = DEPORTE[g.colores[0]];
      const vueltas = Math.max(1, Math.min(5, Math.floor((z.abajo - desde) / 110)));
      const pasoY = (z.abajo - desde) / vueltas;
      const r = pasoY / 2;
      const recto = z.ancho - r * 2;
      const tramo = recto + Math.PI * r;
      const total = vueltas * tramo - Math.PI * r;
      const punto = (d: number): [number, number] => {
        const fila = Math.min(vueltas - 1, Math.floor(d / tramo));
        const resto = d - fila * tramo;
        const ida = fila % 2 === 0;
        const yy = desde + (fila + 0.5) * pasoY;
        if (resto <= recto) return [z.x + r + (ida ? resto : recto - resto), yy];
        const a = (resto - recto) / r - Math.PI / 2;
        return [(ida ? z.x + r + recto : z.x + r) + (ida ? 1 : -1) * Math.cos(a) * r, yy + r + Math.sin(a) * r];
      };
      const traza = (hasta: number) => {
        c.beginPath();
        for (let d = 0; d <= hasta; d += 6) c.lineTo(...punto(d));
        c.lineTo(...punto(hasta));
        c.stroke();
      };
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = 26;
      c.strokeStyle = 'rgba(13, 19, 20, 0.12)';
      traza(total);
      c.strokeStyle = color;
      traza(total * p);
      if (e.maratones > 0 && e.maratones <= 120) {
        c.fillStyle = TINTA;
        for (let i = 1; i <= e.maratones; i++) {
          const f = (i * 42.195) / e.km;
          if (f > p) break;
          const [px, py] = punto(f * total);
          c.beginPath();
          c.arc(px, py, 7, 0, 7);
          c.fill();
        }
      }
      const [cx, cy] = punto(total * p);
      c.fillStyle = TINTA;
      c.beginPath();
      c.arc(cx, cy, 30, 0, 7);
      c.fill();
      c.fillStyle = PAPEL;
      c.beginPath();
      c.arc(cx, cy, 12, 0, 7);
      c.fill();
      break;
    }
    case 'deportes': {
      titulo('Esto es lo tuyo');
      const desde = z.arriba + 130;
      const paso = Math.min(190, (z.abajo - desde) / e.filas.length);
      const maximo = e.filas[0]?.horas ?? 1;
      e.filas.forEach((f, i) => {
        const p = entra(t, 0.4 + i * 0.16, 0.9);
        const y = desde + i * paso;
        const tam = Math.min(48, paso * 0.3);
        texto(l, DEPORTES[f.deporte], z.x, y + tam, { tam, color: tinta, max: z.ancho * 0.65, alfa: p });
        texto(l, con(f.horas * p, 'h'), z.x + z.ancho, y + tam, { tam, color: tinta, peso: 750, alinea: 'right', alfa: p });
        caja(l, z.x, y + tam * 1.45, Math.max(24, (z.ancho * f.horas) / maximo) * p, paso * 0.34, 18, DEPORTE[f.deporte]);
      });
      break;
    }
    case 'meses': {
      titulo('Tu mes fue');
      const p = entra(t, 0.9, 0.7);
      const y = z.arriba + 210;
      texto(l, NOMBRES_MES[e.mejor] ?? '', z.x - 4, y, { tam: 170, color: tinta, peso: 850, ancho: true, max: z.ancho, alfa: p });
      texto(l, `${con(e.horas[e.mejor], 'horas')} de entreno`, z.x, y + 76, { tam: 48, color: tinta, alfa: p });
      const desde = y + 150;
      const alto = z.abajo - desde - 60;
      const maximo = Math.max(...e.horas);
      const paso = z.ancho / 12;
      e.horas.forEach((v, i) => {
        const q = entra(t, 0.25 + i * 0.06, 0.8);
        const altura = (alto * v * q) / maximo;
        const destaca = i === e.mejor;
        const x = z.x + i * paso + paso * 0.1;
        c.globalAlpha = destaca ? 1 : 1 - 0.72 * p;
        caja(l, x, desde + alto - altura, paso * 0.8, altura, 16, destaca ? DEPORTE[g.colores[0]] : TINTA);
        c.globalAlpha = 1;
        texto(l, MESES[i] ?? '', x + paso * 0.4, z.abajo, { tam: 30, color: tinta, peso: destaca ? 800 : 500, alinea: 'center' });
      });
      break;
    }
    case 'records': {
      titulo('Tus días más grandes');
      const desde = z.arriba + 120;
      const paso = (z.abajo - desde) / e.filas.length;
      e.filas.forEach((f, i) => {
        const p = entra(t, 0.4 + i * 0.35, 0.7);
        const x = z.x + (1 - p) * 120;
        const y = desde + i * paso;
        const tam = Math.min(150, paso * 0.48);
        c.globalAlpha = p;
        c.fillStyle = TINTA;
        c.fillRect(z.x, y, z.ancho * p, 5);
        c.globalAlpha = 1;
        texto(l, f.titulo, x, y + 62, { tam: 42, color: tinta, peso: 650, alfa: p });
        texto(l, f.pie, z.x + z.ancho, y + 62, { tam: 34, color: tinta, alinea: 'right', max: z.ancho * 0.55, alfa: p });
        texto(l, f.valor, x - 4, y + 62 + tam, { tam, color: tinta, peso: 850, ancho: true, max: z.ancho, alfa: p });
      });
      break;
    }
    case 'constancia': {
      titulo('Tu racha más larga');
      const p = entra(t, 0.3, 1);
      const y = z.arriba + 330;
      const cifra = num(Math.round(e.dias * p));
      const ancho = texto(l, cifra, z.x - 8, y, { tam: 320, color: tinta, peso: 850, ancho: true, max: z.ancho * 0.7 });
      texto(l, e.dias === 1 ? 'día' : 'días', z.x + ancho + 24, y, { tam: 90, color: tinta, peso: 700 });
      texto(l, e.periodo, z.x, y + 76, { tam: 44, color: tinta, max: z.ancho, alfa: p });
      // Actividades por día de la semana.
      const q = entra(t, 1.3, 0.6);
      const desde = y + 160;
      texto(l, `Tu día: ${DIAS_SEMANA[e.favorito]?.toLowerCase() ?? ''}`, z.x, desde + 40, { tam: 52, color: tinta, peso: 650, max: z.ancho, alfa: q });
      const arriba = desde + 90;
      const alto = z.abajo - arriba - 60;
      const maximo = Math.max(1, ...e.semana);
      const paso = z.ancho / 7;
      e.semana.forEach((v, i) => {
        const altura = (alto * v * entra(t, 1.2 + i * 0.08, 0.8)) / maximo;
        const destaca = i === e.favorito;
        c.globalAlpha = destaca ? 1 : 0.28;
        caja(l, z.x + i * paso + paso * 0.08, arriba + alto - altura, paso * 0.84, altura, 22, destaca ? DEPORTE[g.colores[0]] : TINTA);
        c.globalAlpha = 1;
        texto(l, DIAS_SEMANA[i]?.slice(0, 3) ?? '', z.x + (i + 0.5) * paso, z.abajo, { tam: 34, color: tinta, peso: destaca ? 800 : 500, alinea: 'center', alfa: q });
      });
      break;
    }
    case 'rutas': {
      titulo(
        e.siluetas.length < e.total
          ? `${num(e.siluetas.length)} de tus ${num(e.total)} recorridos`
          : e.total === 1
            ? 'Tu recorrido'
            : `Tus ${num(e.total)} recorridos`,
      );
      const desde = z.arriba + 110;
      const alto = z.abajo - desde;
      const n = e.siluetas.length;
      let columnas = 1;
      while ((z.ancho / columnas) * Math.ceil(n / columnas) > alto) columnas++;
      const lado = z.ancho / columnas;
      c.lineWidth = Math.max(4, lado * 0.035);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      e.siluetas.forEach(({ silueta, deporte }, i) => {
        const p = entra(t, 0.3 + (i / n) * 1.6, 1.3);
        const k = (lado * 0.78) / 100;
        const x = z.x + (i % columnas) * lado + lado * 0.11;
        const y = desde + Math.floor(i / columnas) * lado + lado * 0.11;
        c.strokeStyle = DEPORTE[deporte];
        c.beginPath();
        let sigue = false;
        for (const q of silueta.slice(0, Math.ceil(silueta.length * p))) {
          if (q && sigue) c.lineTo(x + q[0] * k, y + q[1] * k);
          else if (q) c.moveTo(x + q[0] * k, y + q[1] * k);
          sigue = q !== null;
        }
        c.stroke();
      });
      break;
    }
    case 'salud': {
      titulo('Y por dentro, de media');
      const desde = z.arriba + 120;
      const paso = (z.abajo - desde) / e.filas.length;
      e.filas.forEach((f, i) => {
        const p = entra(t, 0.4 + i * 0.35, 0.7);
        const y = desde + i * paso;
        const tam = Math.min(150, paso * 0.48);
        texto(l, f.titulo, z.x, y + 62, { tam: 42, color: tinta, peso: 650, alfa: p });
        texto(l, f.valor, z.x - 4 + (1 - p) * 120, y + 62 + tam, { tam, color: tinta, peso: 850, ancho: true, max: z.ancho, alfa: p });
      });
      break;
    }
    case 'cierre': {
      const apaisado = w > h;
      const radio = apaisado ? h * 0.42 : h > w ? w * 0.4 : w * 0.28;
      const x = apaisado ? z.x + radio : w / 2;
      const y = apaisado ? h / 2 : (h > w ? z.arriba - 60 : 50) + radio;
      esfera(l, g, x, y, radio, entra(t, 0, 1.6));
      const p = entra(t, 0.2, 0.6);
      const max = radio * 1.1;
      texto(l, g.titular, x, y - radio * 0.2, { tam: radio * 0.12, color: PAPEL, alinea: 'center', max, alfa: p });
      texto(l, String(g.anio), x, y + radio * 0.17, { tam: radio * 0.4, color: PAPEL, peso: 800, ancho: true, alinea: 'center', max, alfa: p });
      const izquierda = apaisado ? x + radio + 110 : z.x;
      const ancho = apaisado ? w - izquierda - MARGEN : z.ancho;
      const arriba = apaisado ? h * 0.2 : y + radio + 50;
      const abajo = apaisado ? h * 0.8 : z.abajo;
      const filas = Math.ceil(e.filas.length / 2);
      const paso = (abajo - arriba) / filas;
      e.filas.forEach((f, i) => {
        const q = entra(t, 0.7 + i * 0.18, 0.6);
        const fx = izquierda + (i % 2) * (ancho / 2);
        const fy = arriba + Math.floor(i / 2) * paso + paso / 2 + (1 - q) * 30;
        const tam = Math.min(120, paso * 0.5);
        texto(l, f.valor, fx, fy, { tam, color: PAPEL, peso: 850, ancho: true, max: ancho / 2 - 30, alfa: q });
        texto(l, f.titulo, fx, fy + 52, { tam: 38, color: '#a2b2b1', max: ancho / 2 - 30, alfa: q });
      });
      break;
    }
  }
  const pie = g.esDemo ? 'Datos de ejemplo' : e.clave === 'cierre' ? 'Hecho con Resumen deportivo' : null;
  if (pie) texto(l, pie, w / 2, h - (h > w ? 170 : 36), { tam: 30, color: tinta, peso: 500, alinea: 'center', alfa: 0.75 });
}

function FONDO(g: Guion, e: Escena): string {
  switch (e.clave) {
    case 'horas':
      return DEPORTE[g.colores[0]];
    case 'records':
      return DEPORTE[g.colores[1]];
    case 'km':
    case 'meses':
    case 'constancia':
    case 'salud':
      return PAPEL;
    default:
      return TINTA;
  }
}

const TRANSICION = 0.55;

/** Dibuja el instante `t` (en segundos) ocupando todo el lienzo. */
export function dibuja(c: CanvasRenderingContext2D, g: Guion, t: number): void {
  const { width, height } = c.canvas;
  const u = Math.min(width, height) / 1080;
  const l: Lienzo = { c, w: width / u, h: height / u };
  const { indice, local } = escenaEn(g, t);
  const escena = g.escenas[indice];
  if (!escena) return;
  c.setTransform(u, 0, 0, u, 0, 0);
  const anterior = g.escenas[indice - 1];
  c.save();
  if (anterior && local < TRANSICION) {
    // La escena nueva se abre en círculo, como la esfera.
    pinta(l, g, anterior, anterior.segundos);
    const p = limita(local / TRANSICION);
    c.beginPath();
    c.arc(l.w / 2, l.h / 2, (Math.hypot(l.w, l.h) / 2) * (p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2), 0, 7);
    c.clip();
  }
  pinta(l, g, escena, local);
  c.restore();
}
