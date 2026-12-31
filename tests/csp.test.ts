import { describe, expect, it } from 'vitest';
import { DIRECTIVAS_CSP, textoCsp } from '../csp';

describe('CSP', () => {
  it('solo permite conexiones al propio sitio', () => {
    expect(textoCsp()).toContain("connect-src 'self';");
  });

  it('no autoriza ningún dominio externo ni código en línea', () => {
    const permitidos = new Set(["'self'", "'none'", 'data:', 'blob:']);
    const valores = Object.values(DIRECTIVAS_CSP).flat();
    expect(valores.filter((valor) => !permitidos.has(valor))).toEqual([]);
  });
});
