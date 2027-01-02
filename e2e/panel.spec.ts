import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { abreFicha, actividad, cargaDemo, subeZip, VISTAS, zipCon } from './ayuda';

test('los filtros actualizan todo, se guardan en la URL y se limpian', async ({ page }) => {
  await cargaDemo(page);
  const estado = page.getByText(/^\d+ de \d+ actividades$/);
  const completo = await estado.textContent();
  const total = page.locator('[data-metrica=actividades]');
  const color = () => page.locator('.reloj .leyenda li', { hasText: 'Ciclismo' }).locator('.marca').evaluate((e) => getComputedStyle(e).backgroundColor);
  const antes = await color();

  await page.getByRole('button', { name: 'Más filtros' }).click();
  await page.getByRole('button', { name: 'Ciclismo', exact: true }).click();
  await page.getByRole('button', { name: 'Natación', exact: true }).click();
  await page.getByLabel('Distancia (km), mínimo').fill('40');
  await expect(page).toHaveURL(/#\/resumen\?deporte=ciclismo%2Cnatacion&km=40%7E/);
  await expect(estado).not.toHaveText(completo ?? '');
  const filtradas = (await total.textContent())?.trim();
  await expect(estado).toHaveText(new RegExp(`^${filtradas ?? 'x'} de`));
  expect(await color()).toBe(antes);

  // La URL basta para recuperar los filtros en otra visita.
  await page.reload();
  await page.getByRole('button', { name: 'Ver demo' }).click();
  await expect(total).toHaveText(filtradas ?? 'x');
  await expect(page.getByLabel('Distancia (km), mínimo')).toHaveValue('40');

  await page.getByRole('link', { name: 'Actividades', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(Number(filtradas));
  await page.getByRole('button', { name: 'Limpiar' }).click();
  await expect(estado).toHaveText(completo ?? 'x');
  await expect(page.getByLabel('Distancia (km), mínimo')).toHaveValue('');
  await expect(page).toHaveURL(/#\/actividades$/);
});

test('cada deporte tiene su escena y se maneja con teclado', async ({ page }) => {
  await cargaDemo(page);
  await expect(page.locator('.apertura .escenario')).toHaveAttribute('data-lista', 'true', { timeout: 20_000 });
  // Fuerza y HIIT van cada uno por su lado.
  for (const deporte of ['HIIT', 'Fuerza']) {
    const meses = page.getByRole('region', { name: `${deporte}, mes a mes` });
    await meses.getByRole('button', { name: /^Feb ?rero$/ }).click();
    await expect(meses).toContainText(/Febrero: (\d+ entrenos?, |sin entrenos)/);
  }

  const bici = page.getByRole('slider', { name: 'Ciclismo, día a día' });
  const antes = await bici.getAttribute('aria-valuetext');
  await bici.focus();
  await page.keyboard.press('Home');
  await expect(bici).not.toHaveAttribute('aria-valuetext', antes ?? 'x');
  await expect(bici).toHaveAttribute('aria-valuetext', /km$/);

  // El estudio lee los FIT solo al acercarse.
  const estudio = page.getByRole('region', { name: 'Cómo son tus HIIT, según tu pulso' });
  await estudio.scrollIntoViewIfNeeded();
  await expect(estudio.getByRole('status')).toHaveText(/^\d+ entrenos con pulso suficiente/, { timeout: 30_000 });
  await expect(estudio.getByRole('img', { name: /^Pulso de/ })).toBeVisible();

  await page.getByRole('navigation', { name: 'Deportes del año' }).getByRole('button', { name: /^Natación/ }).click();
  await expect(page.getByRole('region', { name: 'Natación' })).toBeInViewport();
});

test('los ejercicios están en Actividades y llevan a sus entrenos', async ({ page }) => {
  await cargaDemo(page);
  await page.getByRole('region', { name: 'HIIT, mes a mes' }).getByRole('link', { name: 'Ver qué ejercicios hiciste' }).click();
  await expect(page).toHaveURL(/#\/actividades\/ejercicios\?.*deporte=hiit/);
  const ejercicios = page.getByRole('region', { name: 'Ejercicios' });
  await ejercicios.getByRole('button', { name: /^Peso muerto/ }).click();
  await expect(ejercicios.getByRole('heading')).toHaveText('Peso muerto');
  // Cambiar un filtro no saca de la página.
  await page.getByRole('button', { name: 'Fuerza', exact: true }).click();
  await expect(page).toHaveURL(/#\/actividades\/ejercicios\?/);
  await page.getByRole('region', { name: 'Tabla de entrenos' }).getByRole('link').first().click();
  await expect(page.getByRole('region', { name: 'Tabla de ejercicios' })).toBeVisible();
});

test('el perfil de Garmin decide quién sale, sin guardarlo', async ({ page }) => {
  await page.goto('');
  const zip = (perfil: object) => zipCon([actividad(1, '2026-03-01')], perfil);
  await subeZip(page, await zip({ gender: 'FEMALE' }));
  await page.getByText('Ajustes', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Según mi perfil' })).toBeChecked();
  await expect(page.getByText('Sale la chica, según tu perfil de Garmin.')).toBeVisible();
  await page.getByText('Figuras quietas').click();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/FEMALE|mujer|chica/);

  await page.reload();
  await subeZip(page, await zip({ displayName: 'Ana' }));
  await page.getByText('Ajustes', { exact: true }).click();
  await expect(page.getByText('Estos datos no dicen el sexo: salen los dos.')).toBeVisible();
});

test('se elige quién sale y se recuerda', async ({ page }) => {
  await cargaDemo(page);
  await page.getByText('Ajustes', { exact: true }).click();
  await page.locator('.segmentos label', { hasText: 'Chica' }).click();
  await page.reload();
  await page.getByText('Ajustes', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Chica' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Figuras quietas' })).toBeChecked();
});

test('la esfera se maneja con teclado y con ratón', async ({ page }) => {
  await cargaDemo(page);
  const esfera = page.getByRole('slider', { name: 'Días de 2026' });
  await esfera.focus();
  await page.keyboard.press('Home');
  await expect(esfera).toHaveAttribute('aria-valuetext', /^1 de enero: Caminar/);
  await page.getByRole('region', { name: 'Día elegido' }).getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

  await page.goBack();
  const caja = await esfera.boundingBox();
  if (!caja) throw new Error('la esfera no se ve');
  // Justo debajo del centro: mitad del año.
  await esfera.click({ position: { x: caja.width / 2, y: caja.height * 0.85 } });
  await expect(esfera).toHaveAttribute('aria-valuetext', /de (junio|julio): /);
});

test('la ficha enseña recorrido, vueltas y un cursor sincronizado', async ({ page }) => {
  await cargaDemo(page);
  await abreFicha(page, 'Rodaje suave');
  await expect(page.getByRole('img', { name: 'Forma del recorrido' })).toBeVisible();
  expect(await page.getByRole('region', { name: 'Tabla de vueltas' }).locator('tbody tr').count()).toBeGreaterThan(3);

  const cursor = page.locator('.recorrido-cursor');
  const x = () => cursor.getAttribute('cx');
  const inicial = await x();
  // Desde la gráfica.
  await page.getByRole('img', { name: /a lo largo de la actividad/ }).hover();
  await expect.poll(x).not.toBe(inicial);
  const conRaton = await x();
  // Y desde el control deslizante, con teclado.
  await page.getByRole('slider', { name: 'Recorrer la actividad' }).focus();
  await page.keyboard.press('End');
  await expect.poll(x).not.toBe(conRaton);

  await page.getByLabel('Buscar un campo').fill('avgHr');
  await expect(page.getByRole('region', { name: 'Campos originales' }).locator('tbody tr')).toHaveCount(1);
});

test('una actividad sin GPS lo dice en vez de inventarlo', async ({ page }) => {
  await cargaDemo(page);
  await abreFicha(page, 'Fuerza');
  await expect(page.getByText('Esta actividad no tiene GPS.')).toBeVisible();
  await expect(page.locator('.metricas div', { hasText: 'Distancia' })).toContainText('sin datos');
});

test('los récords llevan a su actividad', async ({ page }) => {
  await cargaDemo(page, '#/records');
  const record = page.getByRole('link', { name: /Mayor distancia/ });
  const valor = (await record.locator('strong').textContent()) ?? '';
  await record.click();
  await expect(page.locator('.metricas div', { hasText: 'Distancia' })).toContainText(valor.split(',')[0] ?? 'x');
});

test('la tabla se ordena, se pagina y se exporta filtrada', async ({ page }) => {
  await cargaDemo(page, '#/actividades?deporte=carrera');
  await page.getByRole('button', { name: 'Distancia' }).click();
  await expect(page.getByRole('columnheader', { name: 'Distancia' })).toHaveAttribute('aria-sort', 'descending');
  const distancias = await page.locator('tbody tr td:nth-child(4)').allTextContents();
  const numeros = distancias.map((d) => Number.parseFloat(d.replace(',', '.')));
  expect(numeros).toEqual([...numeros].sort((a, b) => b - a));
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByText(/^Página 2 de/)).toBeVisible();

  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  const lineas = readFileSync(await (await descarga).path(), 'utf8').trim().split('\r\n');
  const estado = await page.getByText(/^\d+ de \d+ actividades$/).textContent();
  expect(lineas.length - 1).toBe(Number.parseInt(estado ?? '', 10));
  expect(lineas.slice(1).every((l) => l.includes(';Carrera;'))).toBe(true);
});

test('el explorador busca, ordena y muestra registros completos', async ({ page }) => {
  await cargaDemo(page, '#/explorador');
  await page.getByRole('button', { name: /UDSFile/ }).first().click();
  await page.getByLabel('Buscar en los registros').fill('2026-02-14');
  const estado = page.getByText(/^\d+ de \d+ registros$/);
  await expect(estado).not.toHaveText('100 de 100 registros');
  await page.getByRole('button', { name: 'calendarDate' }).click();
  await page.getByRole('button', { name: /^Ver / }).first().click();
  await expect(page.getByRole('dialog')).toContainText('"calendarDate"');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

for (const tema of ['light', 'dark'] as const) {
  test(`accesibilidad y contraste AA en modo ${tema === 'light' ? 'claro' : 'oscuro'}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme: tema, reducedMotion: 'reduce' });
    const revisa = async (nombre: string) => {
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.map((v) => [nombre, v.id, v.nodes.slice(0, 3).map((n) => n.html)])).toEqual([]);
    };
    await page.goto('');
    await revisa('inicio');
    await cargaDemo(page);
    for (const vista of ['actividades/ejercicios', ...VISTAS]) {
      await page.goto(`#/${vista}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
      await revisa(vista);
    }
    await abreFicha(page, 'Rodaje suave');
    await revisa('ficha');
  });
}

test.describe('móvil de 360 px', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('ninguna pantalla desborda y los filtros se despliegan', async ({ page }) => {
    const desborde = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.goto('');
    expect(await desborde()).toBeLessThanOrEqual(0);
    await cargaDemo(page);
    for (const vista of ['actividades/ejercicios', ...VISTAS]) {
      await page.goto(`#/${vista}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeAttached();
      expect(await desborde(), vista).toBeLessThanOrEqual(0);
    }
    await page.getByRole('button', { name: /UDSFile/ }).first().tap();
    await expect(page.getByLabel('Buscar en los registros')).toBeVisible();
    expect(await desborde(), 'fichero del explorador').toBeLessThanOrEqual(0);

    await abreFicha(page, 'Rodaje suave');
    expect(await desborde(), 'ficha').toBeLessThanOrEqual(0);
    await page.goto('#/actividades');

    await expect(page.getByLabel('Desde')).toBeHidden();
    await page.getByRole('button', { name: /Más filtros/ }).tap();
    await expect(page.getByLabel('Desde')).toBeVisible();
    expect(await desborde(), 'filtros').toBeLessThanOrEqual(0);
  });

  test('se puede elegir un día tocando la esfera', async ({ page }) => {
    await cargaDemo(page);
    const esfera = page.getByRole('slider', { name: 'Días de 2026' });
    await esfera.scrollIntoViewIfNeeded();
    const caja = await esfera.boundingBox();
    if (!caja) throw new Error('la esfera no se ve');
    await page.touchscreen.tap(caja.x + caja.width * 0.86, caja.y + caja.height / 2);
    await expect(esfera).toHaveAttribute('aria-valuetext', /de (marzo|abril): /);
  });
});
