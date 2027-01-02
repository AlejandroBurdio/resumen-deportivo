import { silueta } from '../calculo/recorrido';
import { curvaDe } from '../calculo/wod';
import { ErrorImportacion, Exportacion } from './exportacion';
import type { Progreso } from './modelo';
import type { Peticion, Respuesta } from './protocolo';

const ambito = self as unknown as {
  onmessage: ((e: MessageEvent<Peticion>) => void) | null;
  postMessage(respuesta: Respuesta): void;
};

let abierta: Exportacion | null = null;

function actual(): Exportacion {
  if (!abierta) throw new ErrorImportacion('No hay ningún ZIP abierto.');
  return abierta;
}

async function atiende(p: Peticion, alProgresar: (progreso: Progreso) => void): Promise<unknown> {
  switch (p.operacion) {
    case 'importa': {
      const nueva = await Exportacion.abre(p.entrada);
      const datos = await nueva.importa(alProgresar);
      abierta = nueva;
      return datos;
    }
    case 'leeFit':
      return actual().leeFit(p.entrada, alProgresar);
    case 'leeRuta': {
      const detalle = await actual().leeFit(p.entrada, alProgresar);
      return detalle && silueta(detalle.muestras.lat, detalle.muestras.lon);
    }
    case 'leePulso': {
      const detalle = await actual().leeFit(p.entrada, alProgresar);
      return detalle && curvaDe(detalle.muestras.t, detalle.muestras.pulso);
    }
    case 'leeJson':
      return actual().leeJson(p.entrada);
  }
}

ambito.onmessage = ({ data: p }) => {
  atiende(p, (progreso) => {
    ambito.postMessage({ id: p.id, clase: 'progreso', progreso });
  }).then(
    (salida) => {
      ambito.postMessage({ id: p.id, clase: 'resultado', salida });
    },
    (error: unknown) => {
      const mensaje = error instanceof ErrorImportacion ? error.message : 'No se ha podido leer el fichero.';
      ambito.postMessage({ id: p.id, clase: 'error', mensaje });
    },
  );
};
