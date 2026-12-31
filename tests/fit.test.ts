import { Encoder, Profile } from '@garmin/fitsdk';
import { beforeAll, describe, expect, it } from 'vitest';
import { generaExportacion } from '../demo/exportacion';
import { fitDeSeguimiento } from '../demo/fit';
import { planificaAnio } from '../demo/plan';
import { Exportacion } from '../src/datos/exportacion';
import { decodificaFit, leeCabecera } from '../src/datos/fit';
import { IndiceFit } from '../src/datos/indiceFit';
import type { Datos } from '../src/datos/modelo';

describe('cabecera FIT', () => {
  it('distingue actividades de otros ficheros sin leerlos enteros', () => {
    const encoder = new Encoder();
    const creado = Date.UTC(2026, 4, 3, 7, 30);
    const mensaje: Record<string, unknown> = { type: 'activity', manufacturer: 'development', timeCreated: new Date(creado) };
    encoder.onMesg(Profile.MesgNum.FILE_ID ?? 0, mensaje);
    const bytes = new Uint8Array(encoder.close());
    expect(leeCabecera(bytes)).toEqual({ esActividad: true, creado });
    expect(leeCabecera(fitDeSeguimiento(creado, 1).slice(0, 512))).toEqual({ esActividad: false, creado });
  });

  it('rechaza lo que no es FIT', () => {
    expect(leeCabecera(new Uint8Array())).toBeNull();
    expect(leeCabecera(new TextEncoder().encode('esto no es un fichero FIT'))).toBeNull();
    expect(decodificaFit(new TextEncoder().encode('esto no es un fichero FIT'))).toBeNull();
    expect(decodificaFit(fitDeSeguimiento(Date.UTC(2026, 0, 1), 1))).toBeNull();
  });
});

describe('FIT de la demo', () => {
  let exportacion: Exportacion;
  let datos: Datos;
  const plan = planificaAnio(2026, 20260101);

  beforeAll(async () => {
    exportacion = await Exportacion.abre(new Blob([await generaExportacion()]));
    datos = await exportacion.importa();
  }, 60_000);

  it('indexa solo los de actividad', async () => {
    const indice = await IndiceFit.crea(exportacion.entradas.values());
    expect(indice.total).toBe(plan.filter((e) => e.conFit).length);
  });

  it('empareja por hora de inicio y coincide con el resumen', async () => {
    const conGps = datos.actividades.find((a) => a.tipo === 'running' && a.pulsoMedio !== null);
    const detalle = await exportacion.leeFit(conGps?.inicioUtc ?? 0);
    expect(detalle?.inicio).toBe(conGps?.inicioUtc);
    expect(detalle?.muestras.t[0]).toBe(0);
    expect(detalle?.muestras.t.at(-1)).toBe(conGps?.transcurrido);
    expect(detalle?.muestras.distancia.at(-1)).toBeCloseTo(conGps?.distancia ?? 0, 0);
    expect(detalle?.muestras.lat[0]).toBeCloseTo(conGps?.original.startLatitude as number, 4);
    expect(detalle?.zonas?.segundos).toEqual(conGps?.zonas);
    expect(detalle?.zonas?.limites).toHaveLength(6);
    expect(detalle?.vueltas).toHaveLength(conGps?.original.lapCount as number);
  });

  it('devuelve null si la actividad no tiene FIT o no hay ninguna a esa hora', async () => {
    const sinFit = plan.find((e) => !e.conFit);
    expect(await exportacion.leeFit(sinFit?.inicio ?? 0)).toBeNull();
    expect(await exportacion.leeFit(Date.UTC(2020, 0, 1))).toBeNull();
  });

  it('no inventa GPS ni distancia donde no los hay', async () => {
    const fuerza = datos.actividades.find((a) => a.deporte === 'fuerza' && a.pulsoMedio !== null);
    const detalle = await exportacion.leeFit(fuerza?.inicioUtc ?? 0);
    expect(detalle?.muestras.lat.every((v) => v === null)).toBe(true);
    expect(detalle?.muestras.distancia.every((v) => v === null)).toBe(true);
    expect(detalle?.vueltas[0]?.distancia).toBeNull();
  });
});
