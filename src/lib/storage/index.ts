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

// turbopackIgnore: rutas solo de tiempo de ejecución; sin esto el build incluye todo el proyecto en la imagen.
const RAIZ_LOCAL = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.STORAGE_LOCAL_DIR ?? "storage");

function rutaSegura(storageKey: string) {
  const ruta = path.resolve(/* turbopackIgnore: true */ RAIZ_LOCAL, storageKey);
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

/**
 * Google Cloud Storage. Credenciales por ADC: en Cloud Run/GCE la cuenta de
 * servicio del entorno; en local, GOOGLE_APPLICATION_CREDENTIALS apuntando al
 * JSON de una cuenta con rol "Storage Object User" sobre el bucket.
 * El bucket debe ser privado: las descargas pasan siempre por la app.
 */
function crearGcs(): Storage {
  const nombreBucket = process.env.GCS_BUCKET;
  if (!nombreBucket) throw new Error("GCS_BUCKET no está definida");
  const prefijo = (process.env.GCS_PREFIX ?? "rrhh").replace(/^\/+|\/+$/g, "");
  // Carga diferida: la librería solo se importa si se usa este driver.
  const bucket = import("@google-cloud/storage").then(({ Storage: Gcs }) => new Gcs().bucket(nombreBucket));

  return {
    async guardar(datos, { carpeta, nombreOriginal, mimeType }) {
      const ext = path.extname(nombreOriginal).toLowerCase().replace(/[^.a-z0-9]/g, "");
      const carpetaLimpia = carpeta.replace(/[^a-z0-9/_-]/gi, "");
      const storageKey = `${carpetaLimpia}/${randomUUID()}${ext}`;
      await (await bucket).file(`${prefijo}/${storageKey}`).save(datos, {
        contentType: mimeType,
        resumable: false,
        metadata: { cacheControl: "private, no-store" },
      });
      return storageKey;
    },
    async leer(storageKey) {
      const [contenido] = await (await bucket).file(`${prefijo}/${storageKey}`).download();
      return contenido;
    },
    async eliminar(storageKey) {
      await (await bucket).file(`${prefijo}/${storageKey}`).delete({ ignoreNotFound: true });
    },
  };
}

let gcs: Storage | undefined;

export function getStorage(): Storage {
  const driver = process.env.STORAGE_DRIVER ?? "local";
  if (driver === "local") return local;
  if (driver === "gcs") return (gcs ??= crearGcs());
  throw new Error(`STORAGE_DRIVER "${driver}" no válido (usa "local" o "gcs")`);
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
