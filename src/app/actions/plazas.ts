"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getUsuarioActual } from "@/lib/auth/dal";
import * as P from "@/lib/servicios/plazas";

export type ResultadoAccion = { error?: string; ok?: boolean } | undefined;

const actorDe = (u: Awaited<ReturnType<typeof getUsuarioActual>>): P.Actor => ({
  id: u.id,
  rol: u.rol,
  areaId: u.areaId,
});

/** Convierte errores de dominio en mensajes; relanza lo demás (incl. redirect). */
function mensajeError(e: unknown): string {
  if (e instanceof P.ErrorDominio) return e.message;
  throw e;
}

const lineas = (v: FormDataEntryValue | null) =>
  String(v ?? "")
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);

const opcional = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").trim();
  return t === "" ? undefined : t;
};

function leerFormulario(fd: FormData) {
  return {
    areaId: String(fd.get("areaId") ?? ""),
    puestoId: opcional(fd.get("puestoId")),
    titulo: String(fd.get("titulo") ?? ""),
    descripcion: opcional(fd.get("descripcion")),
    salarioMin: String(fd.get("salarioMin") ?? ""),
    salarioMax: opcional(fd.get("salarioMax")),
    beneficios: lineas(fd.get("beneficios")),
    responsabilidades: lineas(fd.get("responsabilidades")),
    requisitos: lineas(fd.get("requisitos")),
    vacantes: String(fd.get("vacantes") ?? "1"),
    modalidad: opcional(fd.get("modalidad")) as P.SolicitudPlazaInput["modalidad"],
    ubicacion: opcional(fd.get("ubicacion")),
    justificacion: opcional(fd.get("justificacion")),
    // Casillas de etiquetas sugeridas + "otras" separadas por coma.
    etiquetas: [...fd.getAll("etiquetas").map(String), ...String(fd.get("etiquetasOtras") ?? "").split(",")],
  };
}

export async function guardarSolicitud(_prev: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const actor = actorDe(await getUsuarioActual());
  const plazaId = opcional(fd.get("plazaId"));
  const datos = leerFormulario(fd);
  let destino: string;

  try {
    if (plazaId) {
      const { areaId: _a, puestoId: _p, ...cambios } = datos;
      void _a; void _p;
      await P.editarSolicitud(actor, plazaId, cambios as Parameters<typeof P.editarSolicitud>[2]);
      // "Guardar y reenviar" cuando RRHH pidió ajustes
      if (fd.get("intencion") === "enviar") {
        await P.cambiarEstado(actor, plazaId, "solicitada", { comentario: "Solicitud actualizada y reenviada" });
      }
      // RRHH publica directo su propio borrador
      if (fd.get("intencion") === "publicar") {
        await P.cambiarEstado(actor, plazaId, "publicada", { comentario: "Publicada por RRHH" });
      }
      destino = `/plazas/${plazaId}`;
    } else {
      const plaza = await P.crearSolicitud(actor, {
        ...(datos as unknown as P.SolicitudPlazaInput),
        borrador: fd.get("intencion") === "borrador",
        publicar: fd.get("intencion") === "publicar",
      });
      destino = `/plazas/${plaza.id}`;
    }
  } catch (e) {
    return { error: mensajeError(e) };
  }
  redirect(destino);
}

export async function cambiarEstadoPlaza(_prev: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const actor = actorDe(await getUsuarioActual());
  try {
    await P.cambiarEstado(actor, String(fd.get("plazaId")), String(fd.get("estado")) as P.EstadoPlaza, {
      comentario: opcional(fd.get("comentario")),
      mensajeCierre: opcional(fd.get("mensajeCierre")),
      notificarPostulantes: fd.get("notificarPostulantes") === "on",
    });
  } catch (e) {
    return { error: mensajeError(e) };
  }
  refresh();
  return { ok: true };
}

export async function eliminarPlazaAccion(_prev: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const actor = actorDe(await getUsuarioActual());
  try {
    await P.eliminarPlaza(actor, String(fd.get("plazaId")));
  } catch (e) {
    return { error: mensajeError(e) };
  }
  redirect("/plazas");
}

export async function agregarNotaAccion(_prev: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const actor = actorDe(await getUsuarioActual());
  try {
    await P.agregarNotaInterna(actor, String(fd.get("plazaId")), String(fd.get("contenido") ?? ""));
  } catch (e) {
    return { error: mensajeError(e) };
  }
  refresh();
  return { ok: true };
}

/** Crea una copia en borrador y lleva a editarla antes de enviarla. */
export async function duplicarPlazaAccion(_prev: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const actor = actorDe(await getUsuarioActual());
  let destino: string;
  try {
    const nueva = await P.duplicarPlaza(actor, String(fd.get("plazaId")));
    destino = `/plazas/${nueva.id}/editar?copia=${encodeURIComponent(nueva.origen)}`;
  } catch (e) {
    return { error: mensajeError(e) };
  }
  redirect(destino);
}
