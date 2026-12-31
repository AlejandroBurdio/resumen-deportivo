import { BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { generaExportacion } from '../demo/exportacion';
import { Exportacion } from '../src/datos/exportacion';
import type { Datos, Progreso } from '../src/datos/modelo';

async function zipCon(ficheros: Record<string, string>): Promise<Blob> {
  const zip = new ZipWriter(new BlobWriter());
  for (const [ruta, contenido] of Object.entries(ficheros)) await zip.add(ruta, new TextReader(contenido));
  return zip.close();
}
const importa = async (b: Blob, p?: (p: Progreso) => void) => (await Exportacion.abre(b)).importa(p);

describe('importación de la demo', () => {
  let datos: Datos;
  const progreso: number[] = [];

  beforeAll(async () => {
    const zip = new Blob([await generaExportacion()]);
    datos = await importa(zip, (p) => progreso.push(p.fraccion));
  }, 60_000);

  it('lee todo sin avisos ni duplicados', () => {
    expect(datos.avisos).toEqual([]);
    expect(datos.actividades.length).toBeGreaterThan(150);
    expect(new Set(datos.actividades.map((a) => a.id)).size).toBe(datos.actividades.length);
    expect(datos.actividades.every((a) => a.dia.startsWith('2026-'))).toBe(true);
    expect(datos.dias).toHaveLength(365);
    expect(datos.ficheros.some((f) => !f.interpretado)).toBe(true);
  });

  it('informa de un progreso creciente hasta el final', () => {
    expect(progreso.length).toBeGreaterThan(10);
    expect([...progreso].sort((a, b) => a - b)).toEqual(progreso);
    expect(progreso.at(-1)).toBe(1);
  });
});

describe('ZIP problemáticos', () => {
  it('explica que el fichero no es un ZIP', async () => {
    await expect(importa(new Blob(['hola']))).rejects.toThrow('Comprueba que es un ZIP');
  });

  it('explica que el ZIP no es de Garmin', async () => {
    await expect(importa(await zipCon({ 'a.json': '{}' }))).rejects.toThrow('no contiene datos de Garmin');
  });

  it('sigue adelante si un fichero está dañado', async () => {
    const datos = await importa(
      await zipCon({
        'x_summarizedActivities.json': '{"roto',
        'UDSFile_a.json': '\uFEFF[{"calendarDate":"2026-01-01","totalSteps":10}]',
      }),
    );
    expect(datos.dias).toHaveLength(1);
    expect(datos.avisos).toEqual(['No se ha podido leer x_summarizedActivities.json.']);
  });
});
