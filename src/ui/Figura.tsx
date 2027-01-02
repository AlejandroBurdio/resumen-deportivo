import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useFiguras, type Figuras } from '../figuras/carga';
import type { Reparto } from '../figuras/teatro';
import { useAjustes } from './ajustes';

/** Tope de píxeles de cada lienzo: por encima no se nota y cuesta. */
const PIXELES = 2_600_000;
/** Imágenes seguidas a menos de 8 por segundo: sin tarjeta gráfica, las figuras se quedan quietas. */
const LENTAS = 12;
let lentas = 0;

const fijasDe = (figuras: Figuras, quietas: boolean) => quietas || figuras.teatro.lento;

export interface Cuadro {
  figuras: Figuras;
  ancho: number;
  alto: number;
  /** Segundos de animación y los transcurridos desde la imagen anterior. */
  t: number;
  dt: number;
  quieta: boolean;
  /** Giro que ha dado la persona al arrastrar. */
  giro: number;
  /** El lienzo ocupa una pantalla de móvil o es más alto que ancho. */
  vertical: boolean;
}

interface PropsEscenario {
  className?: string;
  /** Dibuja un instante y devuelve el lienzo del que se copia. */
  pinta: (c: Cuadro) => HTMLCanvasElement;
  /** Cambia cuando hay que volver a pintar aunque nada se mueva. */
  clave?: string;
  /** Recibe lo arrastrado, en anchos del lienzo. Sin esto, arrastrar gira la figura. */
  alArrastrar?: (fraccion: number) => void;
  /** Un toque sin arrastrar, en fracciones del lienzo. */
  alTocar?: (x: number, y: number) => void;
}

/**
 * Lienzo en el que actúan las figuras. Solo trabaja mientras está a la vista.
 * Es un apoyo visual: lo que cuenta está siempre escrito al lado.
 */
export function Escenario({ className = '', pinta, clave = '', alArrastrar, alTocar }: PropsEscenario) {
  const figuras = useFiguras();
  const { quietas } = useAjustes();
  const lienzo = useRef<HTMLCanvasElement>(null);
  const estado = useRef({ t: 0, giro: 0, inercia: 0, x: 0, desde: [0, 0], arrastra: false });
  const [lista, setLista] = useState(false);

  const cuadro = useEffectEvent((dt: number) => {
    const c = lienzo.current;
    const e = estado.current;
    if (!c || !figuras || c.width === 0 || c.height === 0) return;
    if (!fijasDe(figuras, quietas)) e.t += dt;
    if (!e.arrastra) {
      e.giro += e.inercia;
      e.inercia *= 0.92;
    }
    const origen = pinta({ figuras, ancho: c.width, alto: c.height, t: e.t, dt, quieta: fijasDe(figuras, quietas), giro: e.giro, vertical: c.width < c.height || window.innerWidth < 768 });
    const d = c.getContext('2d');
    if (!d) return;
    d.clearRect(0, 0, c.width, c.height);
    d.drawImage(origen, 0, 0, c.width, c.height, 0, 0, c.width, c.height);
    if (!lista) setLista(true);
  });

  useEffect(() => {
    const c = lienzo.current;
    if (!c || !figuras) return;
    const tope = figuras.teatro.lento ? PIXELES / 10 : PIXELES;
    const fijas = fijasDe(figuras, quietas);
    let visible = false;
    let pedido = 0;
    let previo = 0;
    const paso = (ahora: number) => {
      const real = previo === 0 ? 0 : Math.max(0, (ahora - previo) / 1000);
      const dt = Math.min(0.05, real);
      if (lentas < LENTAS) lentas = real > 0.125 && real < 1 ? lentas + 1 : 0;
      previo = ahora;
      cuadro(dt);
      const e = estado.current;
      pedido = visible && ((!fijas && lentas < LENTAS) || e.arrastra || Math.abs(e.inercia) > 1e-4) ? requestAnimationFrame(paso) : 0;
    };
    const despierta = () => {
      if (pedido !== 0 || !visible) return;
      previo = 0;
      pedido = requestAnimationFrame(paso);
    };
    const mide = new ResizeObserver(() => {
      const { width, height } = c.getBoundingClientRect();
      const escala = Math.min(window.devicePixelRatio, 2, Math.sqrt(tope / Math.max(1, width * height)));
      c.width = Math.round(width * escala);
      c.height = Math.round(height * escala);
      // Cambiar de tamaño borra el lienzo: se repinta en el acto.
      if (visible) cuadro(0);
    });
    const mira = new IntersectionObserver(([entrada]) => {
      visible = entrada?.isIntersecting ?? false;
      if (visible) despierta();
      else {
        cancelAnimationFrame(pedido);
        pedido = 0;
      }
    });
    mide.observe(c);
    mira.observe(c);
    c.addEventListener('pointerdown', despierta);
    return () => {
      mide.disconnect();
      mira.disconnect();
      cancelAnimationFrame(pedido);
      c.removeEventListener('pointerdown', despierta);
    };
  }, [figuras, quietas, clave]);

  return (
    <canvas
      ref={lienzo}
      className={`escenario ${className}`}
      aria-hidden="true"
      data-lista={lista}
      onPointerDown={(e) => {
        Object.assign(estado.current, { arrastra: true, x: e.clientX, desde: [e.clientX, e.clientY] });
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const s = estado.current;
        if (!s.arrastra) return;
        const movido = e.clientX - s.x;
        s.x = e.clientX;
        if (alArrastrar) alArrastrar(movido / e.currentTarget.clientWidth);
        else {
          s.inercia = -movido * 0.004;
          s.giro += s.inercia;
        }
      }}
      onPointerUp={(e) => {
        const s = estado.current;
        s.arrastra = false;
        const [x = 0, y = 0] = s.desde;
        if (!alTocar || Math.hypot(e.clientX - x, e.clientY - y) > 6) return;
        const r = e.currentTarget.getBoundingClientRect();
        alTocar((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      }}
      onPointerCancel={() => {
        estado.current.arrastra = false;
      }}
    />
  );
}

interface PropsFigura {
  ejercicio: string;
  reparto: Reparto;
  className?: string;
  /** Sitio de la figura dentro del lienzo, en pantallas anchas. */
  x?: number;
  cabeAncho?: number;
}

/** Uno o dos atletas haciendo un movimiento. En vertical se colocan abajo, bajo el texto. */
export function Figura({ ejercicio, reparto, className, x = 0.5, cabeAncho = 1 }: PropsFigura) {
  return (
    <Escenario
      {...(className === undefined ? {} : { className })}
      clave={`${ejercicio} ${reparto} ${x}`}
      pinta={({ figuras, ancho, alto, t, quieta, giro, vertical }) => {
        return figuras.teatro.pinta({
          ejercicio,
          reparto,
          t: quieta ? figuras.modulos.pose(ejercicio) : t,
          ancho,
          alto,
          giro,
          x: vertical ? 0.5 : x,
          // A dúo en vertical se recortan las tarimas, no a los atletas.
          cabeAncho: vertical ? (reparto === 'dos' ? 1.14 : 1) : cabeAncho,
          cabeAlto: 0.96,
        });
      }}
    />
  );
}
