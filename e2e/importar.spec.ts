import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { abreFicha, actividad, cargaDemo, DEMO, subeZip, VISTAS, zipCon } from './ayuda';

test('importar y recorrer todo no hace ninguna petición a otros dominios ni envía datos', async ({ page, context }) => {
  const peticiones: { url: string; metodo: string }[] = [];
  const errores: string[] = [];
  context.on('request', (r) => peticiones.push({ url: r.url(), metodo: r.method() }));
  page.on('websocket', (w) => peticiones.push({ url: w.url(), metodo: 'WEBSOCKET' }));
  page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
  page.on('pageerror', (e) => errores.push(e.message));

  await page.goto('');
  await subeZip(page, DEMO);
  await expect(page.getByText(/actividades$/).first()).toBeVisible();
  for (const vista of VISTAS) {
    await page.goto(`#/${vista}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
  }
  await page.getByRole('button', { name: /user_profile/ }).click();
  await expect(page.getByRole('cell', { name: 'Persona de ejemplo' })).toBeVisible();
  await abreFicha(page, 'Rodaje suave');

  const origen = new URL(page.url()).origin;
  const externas = peticiones.filter((p) => !p.url.startsWith(`${origen}/`) && !/^(blob|data):/.test(p.url));
  expect(peticiones.length).toBeGreaterThan(5);
  expect(externas).toEqual([]);
  expect(peticiones.filter((p) => p.metodo !== 'GET')).toEqual([]);
  // Con un ZIP propio no se descarga ni siquiera la demo.
  expect(peticiones.filter((p) => p.url.includes('.zip'))).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(errores).toEqual([]);
});

test('una vez abierto el ZIP, todo funciona sin conexión', async ({ page, context }) => {
  await cargaDemo(page);
  // Las secciones diferidas se precargan nada más abrir el ZIP.
  await page.waitForFunction(() => {
    const pedidos = performance.getEntriesByType('resource').map((r) => r.name);
    return ['Graficas', 'Ficha', 'Salud', 'Rutas', 'Historia', 'exporta'].every((s) =>
      pedidos.some((p) => p.includes(`/assets/${s}-`) && p.endsWith('.js')),
    );
  });
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  await abreFicha(page, 'Rodaje suave');
  await page.goto('#/salud');
  await expect(page.getByRole('img', { name: /Fases del sueño/ })).toBeVisible();
  await page.goto('#/historia');
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar esta imagen' }).click();
  expect((await descarga).suggestedFilename()).toBe('mi-2026.png');
});

test('la CSP bloquea las conexiones externas', async ({ page }) => {
  await page.goto('');
  const directiva = await page.evaluate(
    () =>
      new Promise((resuelve) => {
        document.addEventListener('securitypolicyviolation', (e) => {
          resuelve(e.effectiveDirective);
        });
        fetch('https://example.com', { mode: 'no-cors' }).catch(() => undefined);
      }),
  );
  expect(directiva).toBe('connect-src');
});

test('se puede arrastrar el ZIP', async ({ page }) => {
  await page.goto('');
  const contenido = readFileSync(DEMO).toString('base64');
  await page.evaluate((base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const datos = new DataTransfer();
    datos.items.add(new File([bytes], 'garmin.zip', { type: 'application/zip' }));
    document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: datos, bubbles: true, cancelable: true }));
  }, contenido);
  await expect(page.getByRole('slider', { name: 'Días de 2026' })).toBeVisible();
});

test('explica los ficheros que no sirven y permite reintentar', async ({ page }) => {
  await page.goto('');
  await subeZip(page, Buffer.from('no soy un zip'));
  await expect(page.getByRole('alert')).toContainText('Comprueba que es un ZIP');
  await subeZip(page, await zipCon([]));
  await expect(page.getByRole('alert')).toContainText('no contiene actividades');
  await subeZip(page, await zipCon([actividad(1, '2026-05-01')]));
  await expect(page.getByText('1 de 1 actividades')).toBeVisible();
});

test('los textos del ZIP se muestran como texto, nunca como HTML', async ({ page }) => {
  const malicioso = '<img src=x onerror="window.atacado=1"><b>hola</b>';
  await page.goto('');
  await subeZip(page, await zipCon([actividad(1, '2026-05-01', { name: malicioso, [malicioso]: malicioso })]));
  await page.goto('#/actividades');
  await page.getByRole('link', { name: malicioso }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(malicioso);
  await expect(page.getByRole('rowheader', { name: malicioso })).toBeVisible();
  await expect(page.getByText('no incluye el registro del reloj')).toBeVisible();
  await page.goto('#/explorador');
  await page.getByRole('button', { name: /summarizedActivities/ }).click();
  await expect(page.getByRole('cell', { name: malicioso }).first()).toBeVisible();
  expect(await page.locator('main img, main b').count()).toBe(0);
  expect(await page.evaluate(() => 'atacado' in window)).toBe(false);
});

test('avisa si las velocidades no cuadran y compara con el año anterior', async ({ page }) => {
  await page.goto('');
  await subeZip(
    page,
    await zipCon([
      actividad(1, '2025-05-01'),
      actividad(2, '2026-04-01'),
      actividad(3, '2026-05-02', { avgSpeed: 2.7778 }),
      actividad(4, '2025-12-01'),
    ]),
  );
  await expect(page.getByText('Avisos de la importación (1)')).toBeVisible();
  // La de diciembre de 2025 no cuenta: los datos de 2026 solo llegan al 2 de mayo.
  await expect(page.getByText('100 % más que en 2025').first()).toBeVisible();
});

test('guardar es opcional, está desactivado y se puede borrar todo', async ({ page }) => {
  const bases = () => page.evaluate(async () => (await indexedDB.databases()).map((b) => b.name));
  await page.goto('');
  await subeZip(page, DEMO);
  const ajustes = page.getByText('Ajustes', { exact: true });
  await ajustes.click();
  const casilla = page.getByRole('checkbox', { name: 'Guardar en este navegador' });
  await expect(casilla).not.toBeChecked();
  expect(await bases()).toEqual([]);

  await casilla.check();
  await expect(page.getByText('Datos guardados en este navegador.')).toBeVisible();
  await page.reload();
  await ajustes.click();
  await expect(casilla).toBeChecked();
  await abreFicha(page, 'Rodaje suave');

  if (!(await casilla.isVisible())) await ajustes.click();
  await page.getByRole('button', { name: 'Borrar mis datos' }).click();
  await expect(page.getByText('Tus datos se han borrado')).toBeVisible();
  expect(await bases()).toEqual([]);
  expect(page.url()).not.toContain('texto=');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Ver demo' })).toBeVisible();
});

test.describe('en otra zona horaria', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });
  test('se conserva la hora local de la actividad', async ({ page }) => {
    await cargaDemo(page, '#/actividades?hasta=2026-01-01');
    await expect(page.getByRole('cell', { name: '01/01/2026 00:20' })).toBeVisible();
  });
});

test('el worker que lee los datos tampoco puede conectarse fuera', async ({ page }) => {
  await cargaDemo(page);
  const worker = page.workers()[0];
  if (!worker) throw new Error('no hay worker');
  const directiva = await worker.evaluate(
    () =>
      new Promise((resuelve) => {
        self.addEventListener('securitypolicyviolation', (e) => {
          resuelve(e.effectiveDirective);
        });
        fetch('https://example.com', { mode: 'no-cors' }).then(
          () => { resuelve('conexión permitida'); },
          () => setTimeout(() => { resuelve('falló sin CSP'); }, 500),
        );
      }),
  );
  expect(directiva).toBe('connect-src');
});
