/**
 * Avisos internos por correo sobre plazas: a RRHH cuando llega (o se reenvía)
 * una solicitud y al solicitante cuando RRHH cambia el estado de su plaza.
 * Nunca lanzan errores: un correo fallido no debe deshacer la acción.
 */
import "server-only";
import { and, eq } from "drizzle-orm";
import { appUrl } from "@/lib/auth/enlace-candidato";
import { db, schema as s } from "@/lib/db";
import { enviarCorreo } from "./correos";

type EstadoPlaza = (typeof s.estadoPlaza.enumValues)[number];

const TEXTO_ESTADO: Partial<Record<EstadoPlaza, string>> = {
  en_revision: "RRHH pidió ajustes a tu solicitud",
  aprobada: "RRHH aprobó tu solicitud",
  rechazada: "RRHH rechazó tu solicitud",
  publicada: "Tu plaza ya está publicada y recibiendo postulaciones",
  en_proceso: "Tu plaza pasó a proceso de evaluación",
  cubierta: "Tu plaza fue marcada como cubierta",
  cancelada: "Tu plaza fue cancelada",
};

async function datosPlaza(plazaId: string) {
  const [p] = await db
    .select({
      id: s.plazas.id,
      codigo: s.plazas.codigo,
      titulo: s.plazas.titulo,
      area: s.areas.nombre,
      solicitanteId: s.plazas.solicitanteId,
      solicitante: s.usuarios.nombre,
      solicitanteEmail: s.usuarios.email,
      solicitanteActivo: s.usuarios.activo,
    })
    .from(s.plazas)
    .innerJoin(s.areas, eq(s.areas.id, s.plazas.areaId))
    .innerJoin(s.usuarios, eq(s.usuarios.id, s.plazas.solicitanteId))
    .where(eq(s.plazas.id, plazaId))
    .limit(1);
  return p;
}

export async function avisarNuevaSolicitud(plazaId: string, reenvio = false) {
  try {
    const p = await datosPlaza(plazaId);
    if (!p) return;
    const admins = await db
      .select({ id: s.usuarios.id, email: s.usuarios.email })
      .from(s.usuarios)
      .where(and(eq(s.usuarios.rol, "admin"), eq(s.usuarios.activo, true)));
    for (const a of admins.filter((x) => x.id !== p.solicitanteId)) {
      await enviarCorreo({
        tipo: "notificacion_solicitud",
        para: a.email,
        asunto: `${reenvio ? "Solicitud actualizada" : "Nueva solicitud de plaza"}: ${p.titulo} (${p.codigo})`,
        titulo: reenvio ? "Una solicitud fue actualizada" : "Nueva solicitud de plaza",
        parrafos: [`${p.solicitante} (${p.area}) ${reenvio ? "reenvió" : "solicitó"} la plaza "${p.titulo}". Está pendiente de revisión.`],
        boton: { texto: "Revisar solicitud", url: `${appUrl()}/plazas/${p.id}` },
        refs: { plazaId: p.id },
      });
    }
  } catch (e) {
    console.error("[avisos] nueva solicitud", e);
  }
}

export async function avisarCambioEstado(plazaId: string, estado: EstadoPlaza, actorId: string, comentario?: string) {
  try {
    const p = await datosPlaza(plazaId);
    const texto = TEXTO_ESTADO[estado];
    // No se avisa a quien hizo el cambio ni a usuarios desactivados.
    if (!p || !texto || p.solicitanteId === actorId || !p.solicitanteActivo) return;
    await enviarCorreo({
      tipo: "notificacion_solicitud",
      para: p.solicitanteEmail,
      asunto: `${texto}: ${p.titulo} (${p.codigo})`,
      titulo: texto,
      parrafos: [`Plaza: "${p.titulo}" (${p.codigo}).`, ...(comentario?.trim() ? [`Comentario de RRHH: ${comentario.trim()}`] : [])],
      boton: { texto: "Ver la plaza", url: `${appUrl()}/plazas/${p.id}` },
      refs: { plazaId: p.id },
    });
  } catch (e) {
    console.error("[avisos] cambio de estado", e);
  }
}
