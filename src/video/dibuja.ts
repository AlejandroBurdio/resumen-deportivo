import type { ClaveDeporte } from '../datos/deportes';
import type { Figuras } from '../figuras/carga';
import type { Pilas } from '../figuras/pilas';
import type { Sierra } from '../figuras/sierra';
import { suaviza } from '../figuras/suaviza';
import type { Reparto } from '../figuras/teatro';
import { DIAS_SEMANA, MESES, NOMBRES_MES, con, num } from '../formato';
import { fondoEscena } from '../ui/colores';
import { escenaEn, POR_MOVIMIENTO, type Escena, type Guion } from './guion';

/*
 * Composición del vídeo. Cada fotograma depende solo del guion y del instante:
 * sirve igual para la vista previa, para saltar a cualquier punto y para exportar.
 */

const TINTA = '#1b1710';
const PAPEL = '#fff4d6';
/** Los colores de cada deporte, como en la web. */
const CLAROS: Record<ClaveDeporte, string> = {
  natacion: '#00a890',
  carrera: '#f47230',
  ciclismo: '#257de0',
  senderismo: '#6a4ce2',
  trail: '#ee7fac',
  paseo: '#008a17',
  fuerza: '#f2a600',
  otros: '#877e6d',
};
/** Sobre tinta. */
const OSCUROS: Record<ClaveDeporte, string> = {
  ...CLAROS,
  ciclismo: '#338ced',
  senderismo: '#9887ef',
  trail: '#e24d8b',
  paseo: '#0aac23',
  otros: '#9a907e',
};

interface Lienzo {
  c: CanvasRenderingContext2D;
  /** Tamaño en unidades de diseño; el lado corto siempre mide 1080. */
  w: number;
  h: number;
  /** null si el navegador no dibuja en 3D: el vídeo sale sin atletas. */
  figuras: Figuras | null;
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
  c.strokeStyle = '#5f5542';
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
    c.strokeStyle = OSCUROS[m.deporte];
    c.beginPath();
    c.moveTo(x + Math.cos(a) * interior, y + Math.sin(a) * interior);
    c.lineTo(x + Math.cos(a) * hasta, y + Math.sin(a) * hasta);
    c.stroke();
  }
}

/** Titular en varias líneas, lo más grande que quepa. Devuelve la altura de la última línea. */
function titular(l: Lienzo, t: string, x: number, y: number, o: { tam: number; max: number; lineas: number; color: string; t: number }): number {
  const { c } = l;
  const parte = (tam: number): string[] | null => {
    c.font = `expanded 800 ${tam}px 'Archivo Variable', system-ui, sans-serif`;
    const lineas: string[] = [];
    let linea = '';
    for (const palabra of t.split(' ')) {
      const junta = linea ? `${linea} ${palabra}` : palabra;
      if (c.measureText(junta).width <= o.max) linea = junta;
      else {
        if (!linea || c.measureText(palabra).width > o.max) return null;
        lineas.push(linea);
        linea = palabra;
      }
    }
    lineas.push(linea);
    return lineas.length <= o.lineas ? lineas : null;
  };
  let { tam } = o;
  let lineas = parte(tam);
  while (!lineas && tam > 30) {
    tam *= 0.94;
    lineas = parte(tam);
  }
  (lineas ?? [t]).forEach((linea, i) => {
    // Cada línea sube desde detrás de su propio borde.
    const p = entra(o.t, 0.12 + i * 0.09, 0.55);
    const base = y + tam * (0.78 + i * 0.98);
    c.save();
    c.beginPath();
    c.rect(x - 20, base - tam * 0.95, o.max + 60, tam * 1.2);
    c.clip();
    texto(l, linea, x, base + (1 - p) * tam * 1.1, { tam, color: o.color, peso: 800, ancho: true, max: o.max });
    c.restore();
  });
  return y + tam * (0.78 + ((lineas?.length ?? 1) - 1) * 0.98);
}

/** Zona del fotograma en la que actúan las figuras. */
interface Hueco {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Copia en el hueco lo que dibuje el teatro al tamaño real del vídeo. */
function copia({ c, w, figuras }: Lienzo, { x, y, w: an, h: al }: Hueco, origen: (ancho: number, alto: number) => HTMLCanvasElement): void {
  const u = (c.canvas.width / w) * (figuras?.teatro.lento ? 0.4 : 1);
  const [pw, ph] = [Math.round(an * u), Math.round(al * u)];
  if (pw < 2 || ph < 2) return;
  c.drawImage(origen(pw, ph), 0, 0, pw, ph, x, y, an, al);
}

function actua(l: Lienzo, hueco: Hueco, t: number, ejercicio: string, reparto: Reparto, giro = 0, cabeAncho = 1): void {
  const { figuras } = l;
  if (!figuras) return;
  // Entra a escena ya en movimiento, subiendo un poco.
  const p = entra(t, 0, 0.5);
  // Se dibuja algo más abajo del hueco para no cortar las tarimas.
  const k = 1.16;
  copia(l, { ...hueco, y: hueco.y + (1 - p) * 60, h: hueco.h * k }, (ancho, alto) =>
    figuras.teatro.pinta({ ejercicio, reparto, t: t + 0.4, ancho, alto, giro, cabeAncho, cabeAlto: 0.96 / k, y: 0.5 / k }),
  );
}

/** Los decorados del año se construyen una vez por escena. */
const decorados = new WeakMap<Escena, { de: Figuras; sierra?: Sierra; pilas?: Pilas }>();
function decorado(e: Escena, figuras: Figuras): { sierra?: Sierra; pilas?: Pilas } {
  let d = decorados.get(e);
  if (d?.de !== figuras) {
    d = { de: figuras };
    if (e.clave === 'deportes' && e.andado) d.sierra = new figuras.modulos.sierra.Sierra(figuras.teatro, e.andado);
    if (e.clave === 'crossfit' && e.parte === 'discos') d.pilas = new figuras.modulos.pilas.Pilas(figuras.teatro, e.discos);
    decorados.set(e, d);
  }
  return d;
}

const MARGEN = 84;

/** Franja útil: en vertical se dejan libres los extremos que tapan las redes. */
function zona({ w, h }: Lienzo) {
  const arriba = h > w ? 250 : 84;
  return { x: MARGEN, arriba, abajo: h - (h > w ? 300 : 110), ancho: w - MARGEN * 2 };
}

/** Texto a un lado y figura al otro en apaisado; en vertical, uno encima del otro. */
function reparte(l: Lienzo) {
  const { w, h } = l;
  const z = zona(l);
  const apaisado = w > h;
  return {
    texto: apaisado ? { ...z, ancho: w * 0.46 } : z,
    figura: apaisado
      ? { x: w * 0.44, y: 0, w: w * 0.56, h }
      : h > w
        ? { x: 0, y: h * 0.36, w, h: h * 0.52 }
        : { x: 0, y: h * 0.42, w, h: h * 0.52 },
    // En cuadrado no cabe un titular de cuatro líneas y la figura debajo.
    tam: w === h ? 92 : 140,
    lineas: w === h ? 3 : 4,
  };
}

function pinta(l: Lienzo, g: Guion, e: Escena, t: number): void {
  const { c, w, h } = l;
  const z = zona(l);
  const fondo = FONDO(e, t);
  const tinta = fondo === TINTA ? PAPEL : TINTA;
  const DEPORTE = fondo === TINTA ? OSCUROS : CLAROS;
  c.fillStyle = fondo;
  c.fillRect(0, 0, w, h);
  const titulo = (s: string) => {
    const p = entra(t, 0.25, 0.5);
    texto(l, s, z.x, z.arriba + 50 - (1 - p) * 30, { tam: 52, color: tinta, peso: 650, max: z.ancho, alfa: p });
  };

  switch (e.clave) {
    case 'portada': {
      const cada = e.segundos / e.figuras.length;
      const i = Math.min(e.figuras.length - 1, Math.floor(t / cada));
      const apaisado = w > h;
      const hueco = apaisado ? { x: w * 0.4, y: h * 0.06, w: w * 0.6, h: h * 0.94 } : { x: 0, y: h * (h > w ? 0.4 : 0.38), w, h: h * (h > w ? 0.46 : 0.6) };
      actua(l, hueco, (i === 0 ? 0 : 1) + t, e.figuras[i] ?? 'otros', e.reparto, 0, apaisado ? 1.05 : 1.12);
      const max = apaisado ? w * 0.44 : z.ancho;
      const y = apaisado ? h * 0.3 : z.arriba;
      const p = entra(t, 0, 0.5);
      texto(l, g.titular, z.x, y + 60, { tam: 84, color: tinta, peso: 700, max, alfa: p });
      titular(l, String(g.anio), z.x - 10, y + 100, { tam: 400, max, lineas: 1, color: tinta, t });
      break;
    }
    case 'horas': {
      // La esfera del año se llena mientras corre el total.
      const apaisado = w > h;
      const radio = apaisado ? h * 0.45 : Math.min(w * 0.48, (z.abajo - z.arriba) * (h > w ? 0.42 : 0.4));
      const x = apaisado ? w - radio - MARGEN : w / 2;
      const y = h / 2 + (h > w ? 0 : apaisado ? 0 : 48);
      const p = entra(t, 0.1, 2.2);
      esfera(l, g, x, y, radio, p);
      const max = radio * 1.12;
      texto(l, num(Math.round(e.horas * p)), x, y + radio * 0.1, { tam: radio * 0.48, color: PAPEL, peso: 800, ancho: true, alinea: 'center', max });
      texto(l, 'horas', x, y + radio * 0.28, { tam: radio * 0.13, color: PAPEL, alinea: 'center' });
      const nota = e.nota ? `${e.nota} sin parar` : '';
      if (apaisado) {
        const fin = titular(l, 'Te has movido', z.x, h * 0.34, { tam: 120, max: w * 0.38, lineas: 3, color: PAPEL, t });
        texto(l, nota, z.x, fin + 90, { tam: 46, color: PAPEL, max: w * 0.38, alfa: entra(t, 1.5, 0.5) });
      } else {
        titulo('Te has movido durante');
        texto(l, nota, w / 2, h > w ? y + radio + 110 : h - 84, { tam: 50, color: PAPEL, alinea: 'center', max: z.ancho, alfa: entra(t, 1.5, 0.5) });
      }
      break;
    }
    case 'crossfit': {
      const r = reparte(l);
      if (e.parte === 'movimientos') {
        const i = Math.min(e.movimientos.length - 1, Math.floor(t / POR_MOVIMIENTO));
        const m = e.movimientos[i];
        if (!m) break;
        // Cada movimiento tiene su propia entrada.
        const suyo = t - i * POR_MOVIMIENTO;
        actua(l, r.figura, suyo, m.figura, m.quien, -0.12 + suyo * 0.1);
        texto(l, e.titulo, z.x, z.arriba + 46, { tam: 46, color: tinta, max: r.texto.ancho, alfa: entra(t, 0.1, 0.4) });
        const fin = titular(l, m.nombre, z.x - 4, z.arriba + 90, { tam: 150, max: r.texto.ancho, lineas: 2, color: tinta, t: suyo });
        texto(l, m.dato, z.x, fin + 84, { tam: 50, color: tinta, max: r.texto.ancho, alfa: entra(suyo, 0.3, 0.4) });
        break;
      }
      const { figuras } = l;
      const pilas = figuras && decorado(e, figuras).pilas;
      if (pilas) {
        copia(l, { x: 0, y: 0, w, h }, (ancho, alto) =>
          pilas.pinta({ mes: e.mes, t, dt: 0, quien: e.quien, ancho, alto, giro: -0.25 + t * 0.1, x: w > h ? 0.72 : 0.5, y: w > h ? 0.52 : h > w ? 0.58 : 0.68, cabeAncho: w > h ? 0.52 : 0.92 }),
        );
      }
      const fin = titular(l, e.titulo, z.x - 4, z.arriba, { tam: r.tam, max: w > h ? w * 0.38 : r.texto.ancho, lineas: 3, color: tinta, t });
      texto(l, e.texto, z.x, fin + 84, { tam: 46, color: tinta, max: w > h ? w * 0.38 : r.texto.ancho, alfa: entra(t, 0.5, 0.5) });
      break;
    }
    case 'deportes': {
      const r = reparte(l);
      const { figuras } = l;
      const sierra = figuras && decorado(e, figuras).sierra;
      if (sierra && e.andado) {
        const s = suaviza(e.andado);
        // Cruza el pico del año a paso normal.
        const pico = s.indexOf(Math.max(...s));
        const dia = Math.min(e.andado.length - 20, Math.max(4, pico - 11)) + t * 4;
        copia(l, { x: 0, y: 0, w, h }, (ancho, alto) => sierra.pinta({ dia, dt: 0, fijo: true, quien: e.quien, ancho, alto, x: w > h ? 0.66 : 0.5 }));
      } else actua(l, r.figura, t, e.figura, e.quien, -0.15 + t * 0.08);
      const fin = titular(l, e.titulo, z.x - 4, z.arriba, { tam: r.tam, max: r.texto.ancho, lineas: r.lineas, color: tinta, t });
      texto(l, e.texto, z.x, fin + 84, { tam: 46, color: tinta, max: r.texto.ancho, alfa: entra(t, 0.5, 0.5) });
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
      c.strokeStyle = 'rgba(27, 23, 16, 0.14)';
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
    case 'records':
    case 'salud': {
      const apaisado = w > h;
      const conFigura = l.figuras !== null && h !== w;
      const ancho = apaisado && conFigura ? w * 0.52 : z.ancho;
      titulo(e.clave === 'records' ? 'Tus días más grandes' : 'Y por dentro, de media');
      const desde = z.arriba + 110;
      const abajo = conFigura && !apaisado ? h * 0.56 : z.abajo;
      if (conFigura) {
        const figura = e.clave === 'records' ? e.figura : 'yoga';
        actua(l, apaisado ? { x: w * 0.56, y: 0, w: w * 0.44, h } : { x: 0, y: h * 0.55, w, h: h * 0.35 }, t, figura, e.quien, t * 0.08);
      }
      const paso = (abajo - desde) / e.filas.length;
      e.filas.forEach((f, i) => {
        const p = entra(t, 0.3 + i * 0.25, 0.6);
        const y = desde + i * paso;
        const tam = Math.min(150, paso * 0.48);
        c.fillStyle = tinta;
        c.fillRect(z.x, y, ancho * p, 5);
        texto(l, f.titulo, z.x, y + 58, { tam: 42, color: tinta, peso: 650, max: ancho * 0.48, alfa: p });
        if (e.clave === 'records') texto(l, e.filas[i]?.pie ?? '', z.x + ancho, y + 58, { tam: 34, color: tinta, alinea: 'right', max: ancho * 0.48, alfa: p });
        texto(l, f.valor, z.x - 4 + (1 - p) * 120, y + 62 + tam, { tam, color: tinta, peso: 850, ancho: true, max: ancho, alfa: p });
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
    case 'cierre': {
      const apaisado = w > h;
      const vertical = h > w;
      const hueco = apaisado ? { x: w * 0.5, y: h * 0.08, w: w * 0.5, h: h * 0.9 } : { x: 0, y: h * (vertical ? 0.29 : 0.24), w, h: h * (vertical ? 0.34 : 0.42) };
      actua(l, hueco, t, 'baile', e.reparto, 0, apaisado ? 1 : 1.12);
      const ancho = apaisado ? w * 0.44 : z.ancho;
      const y = apaisado ? 120 : vertical ? z.arriba - 20 : 60;
      texto(l, g.titular, z.x, y + 50, { tam: 60, color: PAPEL, peso: 700, max: ancho, alfa: entra(t, 0.1, 0.5) });
      const fin = titular(l, String(g.anio), z.x - 6, y + 78, { tam: vertical ? 300 : 210, max: ancho, lineas: 1, color: PAPEL, t });
      const arriba = apaisado ? fin + 70 : vertical ? h * 0.65 : h * 0.67;
      const filas = Math.ceil(e.filas.length / 2);
      const paso = ((apaisado ? h - 110 : z.abajo) - arriba) / filas;
      e.filas.forEach((f, i) => {
        const q = entra(t, 0.5 + i * 0.15, 0.6);
        const fx = z.x + (i % 2) * (ancho / 2);
        const tam = Math.min(110, paso * 0.5);
        const fy = arriba + Math.floor(i / 2) * paso + tam + (1 - q) * 30;
        texto(l, f.valor, fx, fy, { tam, color: PAPEL, peso: 850, ancho: true, max: ancho / 2 - 30, alfa: q });
        texto(l, f.titulo, fx, fy + 48, { tam: 36, color: '#d9cba6', max: ancho / 2 - 30, alfa: q });
      });
      break;
    }
  }
  const pie = g.esDemo ? 'Datos de ejemplo' : e.clave === 'cierre' ? 'Hecho con Resumen deportivo' : null;
  if (pie) texto(l, pie, w / 2, h - (h > w ? 170 : 36), { tam: 30, color: tinta, peso: 500, alinea: 'center', alfa: 0.75 });
}

function FONDO(e: Escena, t: number): string {
  switch (e.clave) {
    case 'portada': {
      const i = Math.min(e.figuras.length - 1, Math.floor((t / e.segundos) * e.figuras.length));
      return fondoEscena(e.figuras[i] ?? 'crossfit');
    }
    case 'crossfit':
      // Alterna los dos amarillos para marcar cada cambio de movimiento.
      return e.parte === 'discos' || Math.floor(t / POR_MOVIMIENTO) % 2 === 1 ? '#f9d257' : fondoEscena('crossfit');
    case 'deportes':
    case 'records':
      return fondoEscena(e.figura);
    case 'salud':
      return fondoEscena('yoga');
    case 'km':
    case 'constancia':
      return PAPEL;
    case 'meses':
      return fondoEscena('otros');
    default:
      return TINTA;
  }
}

const TRANSICION = 0.45;

/** Dibuja el instante `t` (en segundos) ocupando todo el lienzo. */
export function dibuja(c: CanvasRenderingContext2D, g: Guion, t: number, figuras: Figuras | null): void {
  const { width, height } = c.canvas;
  const u = Math.min(width, height) / 1080;
  const l: Lienzo = { c, w: width / u, h: height / u, figuras };
  const { indice, local } = escenaEn(g, t);
  const escena = g.escenas[indice];
  if (!escena) return;
  c.setTransform(u, 0, 0, u, 0, 0);
  const anterior = g.escenas[indice - 1];
  c.save();
  // La escena nueva empuja hacia arriba a la anterior, como al bajar por la web.
  const p = anterior && local < TRANSICION ? local / TRANSICION : 1;
  const sube = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
  if (anterior && p < 1) {
    c.save();
    c.beginPath();
    c.rect(0, 0, l.w, l.h * (1 - sube));
    c.clip();
    c.translate(0, -l.h * sube);
    pinta(l, g, anterior, anterior.segundos);
    c.restore();
  }
  c.beginPath();
  c.rect(0, l.h * (1 - sube), l.w, l.h);
  c.clip();
  c.translate(0, l.h * (1 - sube));
  pinta(l, g, escena, local);
  c.restore();
}
