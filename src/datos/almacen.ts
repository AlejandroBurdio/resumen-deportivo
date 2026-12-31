import { Dexie, type EntityTable } from 'dexie';

interface Guardado {
  id: 'zip';
  zip: Blob;
}

const NOMBRE = 'resumen-deportivo';

/*
 * Solo se usa si la persona activa "Guardar en este navegador". Se guarda el
 * ZIP tal cual: al volver pasa por el mismo parser y no hay un segundo formato
 * que mantener.
 */
function abre() {
  const db = new Dexie(NOMBRE) as Dexie & { ficheros: EntityTable<Guardado, 'id'> };
  db.version(1).stores({ ficheros: 'id' });
  return db;
}

export async function guardaZip(zip: Blob): Promise<void> {
  const db = abre();
  try {
    await db.ficheros.put({ id: 'zip', zip });
  } finally {
    db.close();
  }
}

export async function recuperaZip(): Promise<Blob | null> {
  try {
    // Preguntar antes evita crear una base de datos a quien no ha guardado nada.
    if (!(await Dexie.exists(NOMBRE))) return null;
    const db = abre();
    try {
      return (await db.ficheros.get('zip'))?.zip ?? null;
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function borraTodo(): Promise<void> {
  await Dexie.delete(NOMBRE);
}
