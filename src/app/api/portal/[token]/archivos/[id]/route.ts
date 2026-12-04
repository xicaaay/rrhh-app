/** Descarga de archivos para el candidato (validado con el token de su enlace). */
import type { NextRequest } from "next/server";
import { respuestaDescarga } from "@/lib/servicios/archivos";
import { ErrorDominio, esUuid } from "@/lib/servicios/plazas";
import { descargarArchivoCandidato } from "@/lib/servicios/postulaciones";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/portal/[token]/archivos/[id]">) {
  const { token, id } = await ctx.params;
  if (!esUuid(id)) return new Response("No encontrado", { status: 404 });
  try {
    const { meta, datos } = await descargarArchivoCandidato(token, id);
    return respuestaDescarga(meta, datos);
  } catch (e) {
    if (e instanceof ErrorDominio) return new Response("No encontrado", { status: 404 });
    throw e;
  }
}
