import { defineConfig, devices } from '@playwright/test';

// Dirección explícita: con "localhost", Firefox a veces prueba antes la IP (v4 o v6) en la que no se escucha.
const PUERTO = 4174;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'line',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/resumen-deportivo/`,
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    // Las cifras animadas darían lecturas a medias; las pruebas de movimiento lo activan.
    contextOptions: { reducedMotion: 'reduce' },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Firefox no admite la emulación de móvil de Playwright.
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grepInvert: /móvil/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  // Se prueba el build, no el servidor de desarrollo: es el que lleva la CSP.
  webServer: {
    // Con --bypass-lock convive con una vista previa abierta en otro puerto.
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${PUERTO} --strictPort --bypass-lock`,
    url: `http://127.0.0.1:${PUERTO}/resumen-deportivo/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
