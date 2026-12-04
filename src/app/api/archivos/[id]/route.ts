/** Descarga de archivos desde el panel (requiere sesión; permisos en el servicio). */
import type { NextRequest } from "next/server";
import { leerSesion } from "@/lib/auth/session";
import { respuestaDescarga } from "@/lib/servicios/archivos";
import { ErrorDominio, esUuid } from "@/lib/servicios/plazas";
import { descargarArchivoPanel } from "@/lib/servicios/postulaciones";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/archivos/[id]">) {
  const usuario = await leerSesion();
  if (!usuario) return new Response("No autorizado", { status: 401 });
  const { id } = await ctx.params;
  if (!esUuid(id)) return new Response("No encontrado", { status: 404 });
  try {
    const { meta, datos } = await descargarArchivoPanel({ id: usuario.id, rol: usuario.rol, areaId: usuario.areaId }, id);
    return respuestaDescarga(meta, datos);
  } catch (e) {
    if (e instanceof ErrorDominio) return new Response("No encontrado", { status: 404 });
    throw e;
  }
}
