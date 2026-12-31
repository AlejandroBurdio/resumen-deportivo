import { useSyncExternalStore } from 'react';

export type Tema = 'claro' | 'oscuro';

const CLAVE = 'tema';
const oscuroDelSistema = window.matchMedia('(prefers-color-scheme: dark)');
const oyentes = new Set<() => void>();

function avisa(): void {
  oyentes.forEach((o) => {
    o();
  });
}

function lee(): Tema {
  const elegido = document.documentElement.dataset.tema;
  if (elegido === 'claro' || elegido === 'oscuro') return elegido;
  return oscuroDelSistema.matches ? 'oscuro' : 'claro';
}

function suscribe(oyente: () => void): () => void {
  oyentes.add(oyente);
  oscuroDelSistema.addEventListener('change', oyente);
  return () => {
    oyentes.delete(oyente);
    oscuroDelSistema.removeEventListener('change', oyente);
  };
}

/** La preferencia de tema es lo único que se recuerda sin pedirlo; no contiene datos personales. */
export function restauraTema(): void {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado === 'claro' || guardado === 'oscuro') document.documentElement.dataset.tema = guardado;
  } catch {
    // Almacenamiento bloqueado: se usa el tema del sistema.
  }
}

export function cambiaTema(tema: Tema): void {
  document.documentElement.dataset.tema = tema;
  try {
    localStorage.setItem(CLAVE, tema);
  } catch {
    // El cambio vale para esta visita.
  }
  avisa();
}

export function useTema(): Tema {
  return useSyncExternalStore(suscribe, lee);
}
