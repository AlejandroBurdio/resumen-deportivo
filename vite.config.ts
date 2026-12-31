import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { pluginCsp } from './csp.ts';
import { pluginDemo } from './demo/plugin.ts';

export default defineConfig({
  // Subruta de GitHub Pages. Con dominio propio: BASE_PATH=/
  base: process.env.BASE_PATH ?? '/resumen-deportivo/',
  plugins: [react(), pluginCsp(), pluginDemo()],
  // Todo en ficheros propios: nada incrustado como data: o en línea.
  worker: { format: 'es' },
  build: { chunkSizeWarningLimit: 700, assetsInlineLimit: 0, cssTarget: ['chrome123', 'firefox120', 'safari17.5'] },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts'],
    environment: 'node',
  },
});
