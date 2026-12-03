import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Almacenamiento de archivos (CVs, enunciados, entregas).
 * Driver "local" para desarrollo; "gcs" (Google Cloud Storage) se agrega
 * implementando esta misma interfaz, sin tocar el resto de la app.
 */
export interface Storage {
  guardar(datos: Buffer, opts: { carpeta: string; nombreOriginal: string; mimeType: string }): Promise<string>;
  leer(storageKey: string): Promise<Buffer>;
  eliminar(storageKey: string): Promise<void>;
}

const RAIZ_LOCAL = path.resolve(process.cwd(), process.env.STORAGE_LOCAL_DIR ?? "storage");

function rutaSegura(storageKey: string) {
  const ruta = path.resolve(RAIZ_LOCAL, storageKey);
  if (!ruta.startsWith(RAIZ_LOCAL + path.sep)) throw new Error("storage_key inválida");
  return ruta;
}

const local: Storage = {
  async guardar(datos, { carpeta, nombreOriginal }) {
    const ext = path.extname(nombreOriginal).toLowerCase().replace(/[^.a-z0-9]/g, "");
    const carpetaLimpia = carpeta.replace(/[^a-z0-9/_-]/gi, "");
    const storageKey = `${carpetaLimpia}/${randomUUID()}${ext}`;
    const ruta = rutaSegura(storageKey);
    await mkdir(path.dirname(ruta), { recursive: true });
    await writeFile(ruta, datos);
    return storageKey;
  },
  leer: (storageKey) => readFile(rutaSegura(storageKey)),
  eliminar: (storageKey) => rm(rutaSegura(storageKey), { force: true }),
};

export function getStorage(): Storage {
  const driver = process.env.STORAGE_DRIVER ?? "local";
  if (driver === "local") return local;
  throw new Error(`STORAGE_DRIVER "${driver}" aún no implementado (pendiente: gcs)`);
}

export const LIMITE_ARCHIVO_BYTES = 10 * 1024 * 1024;
export const MIME_PERMITIDOS = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/png",
  "image/jpeg",
  "application/zip",
  "text/plain",
]);
