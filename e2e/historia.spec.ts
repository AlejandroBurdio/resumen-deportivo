import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { cargaDemo } from './ayuda';

test('las cifras y los meses cambian la esfera', async ({ page }) => {
  await cargaDemo(page);
  const esfera = page.getByRole('slider', { name: 'Días de 2026' });
  await expect(esfera).toContainText('horas en 2026');
  await page.getByRole('button', { name: /^Kilómetros/ }).click();
  await expect(esfera).toContainText('kilómetros en 2026');

  // El nombre de marzo está a la derecha del centro.
  const caja = await esfera.boundingBox();
  if (!caja) throw new Error('la esfera no se ve');
  await esfera.click({ position: { x: caja.width * 0.76, y: caja.height * 0.43 } });
  await expect(page).toHaveURL(/desde=2026-03-01&hasta=2026-03-31/);
  const marzo = page.getByRole('button', { name: 'Mar', exact: true });
  await expect(marzo).toHaveAttribute('aria-pressed', 'true');
  await marzo.click();
  await expect(page).not.toHaveURL(/desde=/);
});

test('se puede ver pasar el año', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await cargaDemo(page);
  await page.getByRole('button', { name: 'Ver pasar el año' }).click();
  await expect(page.getByRole('slider', { name: 'Días de 2026' })).toContainText(/horas, \d+ de /);
  await page.getByRole('button', { name: 'Parar' }).click();
  await expect(page.getByRole('slider', { name: 'Días de 2026' })).toContainText('horas en 2026');
});

test('pulsar un mes en la gráfica lo abre por días', async ({ page }) => {
  await cargaDemo(page, '#/graficas');
  const grafica = page.getByRole('img', { name: 'Horas por mes y deporte' });
  const caja = await grafica.boundingBox();
  if (!caja) throw new Error('la gráfica no se ve');
  await grafica.click({ position: { x: caja.width - 50, y: caja.height / 2 } });
  await expect(page.getByRole('heading', { name: 'Diciembre, día a día' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Horas por día y deporte' })).toBeVisible();
  await page.getByRole('button', { name: 'Todo el año' }).click();
  await expect(page.getByRole('heading', { name: 'Mes a mes' })).toBeVisible();
});

test('el mural dibuja los recorridos y lleva a la actividad', async ({ page }) => {
  await cargaDemo(page, '#/rutas?deporte=trail');
  await expect(page.getByRole('heading', { name: /^\d+ recorridos$/ })).toBeVisible({ timeout: 20_000 });
  await page.locator('.mural a').first().click();
  await expect(page.getByRole('img', { name: 'Forma del recorrido' })).toBeVisible();
});

test('el vídeo se recorre, se personaliza y se descarga sin salir del navegador', async ({ page, context }) => {
  test.slow();
  const ajenas: string[] = [];
  await cargaDemo(page, '#/historia');
  const origen = new URL(page.url()).origin;
  context.on('request', (r) => {
    if (!r.url().startsWith(`${origen}/`) && !/^(blob|data):/.test(r.url())) ajenas.push(r.url());
    if (r.method() !== 'GET') ajenas.push(r.method());
  });

  await page.getByRole('button', { name: 'Ir a Kilómetros' }).click();
  await expect(page.getByText(/^Escena actual: .*kilómetros/)).toBeAttached();
  await expect(page.getByRole('checkbox', { name: 'Recorridos' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Salud' })).not.toBeChecked();

  for (const escena of ['Horas', 'Fuerza y HIIT', 'Ejercicios', 'Deportes', 'Kilómetros', 'Meses', 'Récords', 'Constancia', 'Resumen final']) {
    await page.getByRole('checkbox', { name: escena }).uncheck();
  }
  await expect(page.getByRole('button', { name: /^Ir a / })).toHaveCount(1);
  await page.locator('.segmentos label', { hasText: 'Cuadrado' }).click();
  await page.getByLabel('Tu nombre').fill('Ana');

  const descarga = page.waitForEvent('download', { timeout: 60_000 }).catch(() => null);
  await page.getByRole('button', { name: 'Descargar vídeo' }).click();
  const aviso = page.getByRole('alert');
  const terminado = page.getByText(/^Vídeo descargado/);
  await expect(aviso.or(terminado)).toBeVisible({ timeout: 60_000 });
  if (await aviso.isVisible()) {
    // Sin codificador lo explica y ofrece la imagen.
    await expect(aviso).toContainText('Este navegador no puede crear vídeos');
    expect(test.info().project.name).not.toBe('chromium');
  } else {
    const fichero = await descarga;
    expect(fichero?.suggestedFilename()).toMatch(/^mi-2026\.(mp4|webm)$/);
    const bytes = readFileSync((await fichero?.path()) ?? '');
    expect(bytes.length).toBeGreaterThan(30_000);
    // Firma de MP4 o de WebM.
    expect(bytes.subarray(4, 8).toString() === 'ftyp' || bytes.readUInt32BE(0) === 0x1a45dfa3).toBe(true);
  }
  expect(ajenas).toEqual([]);
});

test('crear el vídeo se puede cancelar', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'depende del codificador de cada navegador');
  // El botón espera a que se lea el pulso de los entrenos.
  test.slow();
  await cargaDemo(page, '#/historia');
  await page.getByRole('button', { name: 'Descargar vídeo' }).click();
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('button', { name: 'Descargar vídeo' })).toBeVisible();
  await expect(page.getByRole('alert')).toBeHidden();
});
