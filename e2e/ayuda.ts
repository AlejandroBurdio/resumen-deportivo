import { expect, type Page } from '@playwright/test';
import { BlobWriter, configure, TextReader, ZipWriter } from '@zip.js/zip.js';

export const DEMO = 'dist/demo.zip';
export const VISTAS = ['resumen', 'historia', 'graficas', 'records', 'actividades', 'rutas', 'salud', 'explorador'] as const;

export async function cargaDemo(page: Page, ruta = ''): Promise<void> {
  await page.goto(ruta);
  await page.getByRole('button', { name: 'Ver demo' }).click();
  await expect(page.getByRole('navigation', { name: 'Secciones' })).toBeVisible();
}

export async function subeZip(page: Page, fichero: string | Buffer): Promise<void> {
  await page
    .locator('input[type=file]')
    .setInputFiles(
      typeof fichero === 'string' ? fichero : { name: 'exportacion.zip', mimeType: 'application/zip', buffer: fichero },
    );
}

export async function abreFicha(page: Page, texto: string): Promise<void> {
  await page.goto(`#/actividades?texto=${encodeURIComponent(texto)}`);
  await page.locator('tbody a').first().click();
  // La primera ficha recorre todos los FIT del ZIP: con varios navegadores a la vez tarda.
  await expect(page.getByRole('img', { name: /a lo largo de la actividad/ })).toBeVisible({ timeout: 20_000 });
}

/** ZIP mínimo con las actividades indicadas y, si hace falta, un perfil. */
export async function zipCon(actividades: object[], perfil?: object): Promise<Buffer> {
  configure({ useWebWorkers: false });
  const zip = new ZipWriter(new BlobWriter());
  await zip.add(
    'DI_CONNECT/x_0_summarizedActivities.json',
    new TextReader(JSON.stringify([{ summarizedActivitiesExport: actividades }])),
  );
  if (perfil) await zip.add('DI_CONNECT/DI-Connect-User/user_profile.json', new TextReader(JSON.stringify(perfil)));
  return Buffer.from(await (await zip.close()).arrayBuffer());
}

export function actividad(id: number, dia: string, extra: object = {}): object {
  return {
    activityId: id,
    name: `Rodaje ${id}`,
    activityType: 'running',
    startTimeLocal: Date.parse(`${dia}T08:00:00Z`),
    startTimeGmt: Date.parse(`${dia}T07:00:00Z`),
    duration: 3_600_000,
    distance: 1_000_000,
    avgSpeed: 0.27778,
    ...extra,
  };
}
