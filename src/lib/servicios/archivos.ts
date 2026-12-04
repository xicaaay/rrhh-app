/**
 * Archivos: valida, guarda el binario en storage y registra sus metadatos.
 * Los permisos de descarga se resuelven en cada servicio (quién puede ver qué).
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { getStorage, LIMITE_ARCHIVO_BYTES, MIME_PERMITIDOS } from "@/lib/storage";
import { ErrorDominio } from "./plazas";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** true si el campo de formulario trae un archivo real (no el File vacío del navegador). */
export const hayArchivo = (v: unknown): v is File => v instanceof File && v.size > 0 && v.name !== "undefined";

export function validarArchivo(archivo: File) {
  if (archivo.size > LIMITE_ARCHIVO_BYTES) {
    throw new ErrorDominio("invalido", `"${archivo.name}" supera el máximo de 10 MB`);
  }
  if (!MIME_PERMITIDOS.has(archivo.type)) {
    throw new ErrorDominio("invalido", `"${archivo.name}": formato no permitido (usa PDF, Word, imagen, ZIP o texto)`);
  }
}

/** Guarda el archivo y devuelve su id. Si la transacción falla, el binario queda huérfano (se limpia aparte). */
export async function guardarArchivo(
  archivo: File,
  carpeta: string,
  opts: { usuarioId?: string; tx?: Tx } = {},
) {
  validarArchivo(archivo);
  const storageKey = await getStorage().guardar(Buffer.from(await archivo.arrayBuffer()), {
    carpeta,
    nombreOriginal: archivo.name,
    mimeType: archivo.type,
  });
  const [fila] = await (opts.tx ?? db)
    .insert(s.archivos)
    .values({
      storageKey,
      nombreOriginal: archivo.name.slice(0, 255),
      mimeType: archivo.type,
      tamanoBytes: archivo.size,
      subidoPorUsuarioId: opts.usuarioId,
    })
    .returning({ id: s.archivos.id });
  return fila.id;
}

export async function leerArchivo(archivoId: string) {
  const [meta] = await db.select().from(s.archivos).where(eq(s.archivos.id, archivoId)).limit(1);
  if (!meta) throw new ErrorDominio("no_encontrado", "Archivo no encontrado");
  const datos = await getStorage().leer(meta.storageKey);
  return { meta, datos };
}

/** Respuesta HTTP de descarga, con nombre original y sin ejecutar contenido en el navegador. */
export function respuestaDescarga(meta: { nombreOriginal: string; mimeType: string }, datos: Buffer) {
  const nombre = encodeURIComponent(meta.nombreOriginal);
  return new Response(new Uint8Array(datos), {
    headers: {
      "Content-Type": meta.mimeType,
      "Content-Disposition": `attachment; filename*=UTF-8''${nombre}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
