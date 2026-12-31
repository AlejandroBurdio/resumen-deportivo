import type { Plugin } from 'vite';

/**
 * Política de seguridad de contenido de la web publicada.
 * `connect-src 'self'` impide que la página envíe datos a otros dominios.
 */
export const DIRECTIVAS_CSP: Readonly<Record<string, readonly string[]>> = {
  'default-src': ["'none'"],
  'script-src': ["'self'"],
  'style-src': ["'self'"],
  'img-src': ["'self'", 'data:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'worker-src': ["'self'", 'blob:'],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
};

export function textoCsp(): string {
  return Object.entries(DIRECTIVAS_CSP)
    .map(([nombre, valores]) => `${nombre} ${valores.join(' ')}`)
    .join('; ');
}

/**
 * Inserta la CSP como primera etiqueta de <head>. GitHub Pages no permite
 * cabeceras propias. Solo actúa en el build: la recarga en caliente de
 * desarrollo necesita scripts en línea.
 */
export function pluginCsp(): Plugin {
  return {
    name: 'csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: textoCsp() },
        injectTo: 'head-prepend',
      },
    ],
  };
}
