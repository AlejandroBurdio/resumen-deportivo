import {
  BufferTarget,
  CanvasSource,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  Quality,
  WebMOutputFormat,
} from 'mediabunny';
import { cargaFiguras } from '../figuras/carga';
import { dibuja } from './dibuja';
import { duracion, type Guion } from './guion';

export const FORMATOS = {
  vertical: { nombre: 'Vertical', ancho: 1080, alto: 1920 },
  cuadrado: { nombre: 'Cuadrado', ancho: 1080, alto: 1080 },
  horizontal: { nombre: 'Horizontal', ancho: 1920, alto: 1080 },
} as const;
export type Formato = keyof typeof FORMATOS;

const FPS = 30;

export class SinCodificador extends Error {}

function lienzo(formato: Formato): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = FORMATOS[formato].ancho;
  canvas.height = FORMATOS[formato].alto;
  const c = canvas.getContext('2d', { alpha: false });
  if (!c) throw new Error('Este navegador no puede dibujar el vídeo.');
  return c;
}

/** Cede el turno a la interfaz sin el freno que sufren los temporizadores en segundo plano. */
const respira = () =>
  new Promise<void>((resuelve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resuelve();
    };
    port2.postMessage(null);
  });

/**
 * Codifica el vídeo en el propio navegador con WebCodecs. MP4 (H.264) si se
 * puede, porque es lo que aceptan todas las redes; si no, WebM.
 */
export async function exportaVideo(
  guion: Guion,
  formato: Formato,
  alProgresar: (fraccion: number) => void,
  senal: AbortSignal,
): Promise<File> {
  const { ancho: width, alto: height } = FORMATOS[formato];
  const codec =
    typeof VideoEncoder === 'undefined'
      ? null
      : ((await getFirstEncodableVideoCodec(['avc'], { width, height })) ??
        (await getFirstEncodableVideoCodec(['vp9', 'vp8', 'av1'], { width, height })));
  if (codec === null) throw new SinCodificador('Este navegador no puede crear vídeos.');
  const esMp4 = codec === 'avc';

  await document.fonts.ready;
  const figuras = await cargaFiguras();
  const c = lienzo(formato);
  const destino = new BufferTarget();
  const salida = new Output({ format: esMp4 ? new Mp4OutputFormat() : new WebMOutputFormat(), target: destino });
  const fuente = new CanvasSource(c.canvas, { codec, quality: new Quality('high') });
  salida.addVideoTrack(fuente, { frameRate: FPS });
  try {
    await salida.start();
    const total = Math.round(duracion(guion) * FPS);
    for (let i = 0; i < total; i++) {
      senal.throwIfAborted();
      dibuja(c, guion, i / FPS, figuras);
      await fuente.add(i / FPS, 1 / FPS);
      if (i % 3 === 0) {
        alProgresar(i / total);
        await respira();
      }
    }
    await salida.finalize();
  } catch (error) {
    if (salida.state !== 'finalized') await salida.cancel();
    throw error;
  }
  if (!destino.buffer) throw new Error('No se ha podido crear el vídeo.');
  const [extension, type] = esMp4 ? ['mp4', 'video/mp4'] : ['webm', 'video/webm'];
  return new File([destino.buffer], `mi-${guion.anio}.${extension}`, { type });
}

/** Imagen fija de un instante. */
export async function exportaImagen(guion: Guion, formato: Formato, t: number): Promise<File> {
  await document.fonts.ready;
  const figuras = await cargaFiguras();
  const c = lienzo(formato);
  dibuja(c, guion, t, figuras);
  const blob = await new Promise<Blob | null>((resuelve) => {
    c.canvas.toBlob(resuelve, 'image/png');
  });
  if (!blob) throw new Error('No se ha podido crear la imagen.');
  return new File([blob], `mi-${guion.anio}.png`, { type: 'image/png' });
}
