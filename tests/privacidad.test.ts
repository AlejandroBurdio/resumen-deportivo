import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { rutasProhibidas } from '../scripts/comprobar-privacidad.mjs';

const SENSIBLES = [
  'exportacion.zip',
  'sub/carpeta/actividad.fit',
  'DI_CONNECT/DI-Connect-User/perfil.json',
  'datos-privados/notas.txt',
  '.env',
  '.env.local',
];
const NORMALES = ['src/App.tsx', 'README.md', 'src/fit/leer.ts'];

describe('protección de datos personales', () => {
  it('.gitignore excluye los ficheros sensibles y solo esos', () => {
    const { stdout } = spawnSync('git', ['check-ignore', '--no-index', '--stdin'], {
      input: [...SENSIBLES, ...NORMALES].join('\n'),
      encoding: 'utf8',
    });
    expect(stdout.trim().split(/\r?\n/)).toEqual(SENSIBLES);
  });

  it('la comprobación previa al push detecta los mismos ficheros', () => {
    expect(rutasProhibidas([...SENSIBLES, ...NORMALES])).toEqual(SENSIBLES);
  });
});
