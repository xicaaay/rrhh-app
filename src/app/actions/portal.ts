"use server";

/**
 * Acciones públicas: postulación y enlace privado del candidato.
 * No usan sesión: el acceso al portal se valida con el token del enlace.
 */
import { refresh } from "next/cache";
import { hayArchivo } from "@/lib/servicios/archivos";
import { ErrorDominio } from "@/lib/servicios/plazas";
import * as Po from "@/lib/servicios/postulaciones";

export type ResultadoPostulacion = { error?: string; url?: string } | undefined;
export type ResultadoPortal = { error?: string; ok?: boolean } | undefined;

function mensajeError(e: unknown): string {
  if (e instanceof ErrorDominio) return e.message;
  console.error("[portal]", e);
  return "No pudimos procesar tu solicitud. Intenta de nuevo en unos minutos.";
}

/** Agrupa los campos con prefijo: varias casillas con el mismo nombre → arreglo. */
function valoresConPrefijo(fd: FormData, prefijos: string[]): Po.ValoresFormulario {
  const out: Po.ValoresFormulario = {};
  for (const clave of new Set(fd.keys())) {
    if (!prefijos.some((p) => clave.startsWith(p))) continue;
    const todos = fd.getAll(clave);
    const archivo = todos.find((v) => v instanceof File);
    if (archivo) out[clave] = archivo as File;
    else out[clave] = todos.length > 1 || clave.endsWith("[]") ? (todos as string[]) : (todos[0] as string);
  }
  // Los grupos de casillas llegan como "nombre[]".
  for (const k of Object.keys(out)) {
    if (k.endsWith("[]")) {
      const v = out[k];
      out[k.slice(0, -2)] = Array.isArray(v) ? v : [String(v)];
      delete out[k];
    }
  }
  return out;
}

export async function postularAccion(_p: ResultadoPostulacion, fd: FormData): Promise<ResultadoPostulacion> {
  // Campo trampa para bots: los humanos no lo ven.
  if (String(fd.get("sitio_web") ?? "") !== "") return { error: "No pudimos procesar tu solicitud." };
  try {
    const r = await Po.postular(
      String(fd.get("codigo") ?? ""),
      {
        nombre: String(fd.get("nombre") ?? ""),
        email: String(fd.get("email") ?? ""),
        telefono: String(fd.get("telefono") ?? ""),
      },
      valoresConPrefijo(fd, ["base:", "extra:"]),
      String(fd.get("fuente") ?? "") || undefined,
    );
    return { url: r.url };
  } catch (e) {
    return { error: mensajeError(e) };
  }
}

export async function iniciarEvaluacionAccion(fd: FormData) {
  await Po.iniciarEvaluacion(String(fd.get("token")), String(fd.get("asignacionId")));
  refresh();
}

export async function entregarEvaluacionAccion(_p: ResultadoPortal, fd: FormData): Promise<ResultadoPortal> {
  try {
    await Po.entregarEvaluacion(
      String(fd.get("token")),
      String(fd.get("asignacionId")),
      valoresConPrefijo(fd, ["p:"]),
      fd.getAll("adjuntos").filter(hayArchivo),
      String(fd.get("comentario") ?? ""),
    );
  } catch (e) {
    return { error: mensajeError(e) };
  }
  refresh();
  return { ok: true };
}

export async function enviarConsultaAccion(_p: ResultadoPortal, fd: FormData): Promise<ResultadoPortal> {
  try {
    await Po.enviarConsulta(String(fd.get("token")), String(fd.get("pregunta") ?? ""));
  } catch (e) {
    return { error: mensajeError(e) };
  }
  refresh();
  return { ok: true };
}
