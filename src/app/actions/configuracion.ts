"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth/dal";
import { hayArchivo } from "@/lib/servicios/archivos";
import * as C from "@/lib/servicios/configuracion-plaza";
import { ErrorDominio } from "@/lib/servicios/plazas";
import type { ResultadoAccion } from "./plazas";

function mensajeError(e: unknown): string {
  if (e instanceof ErrorDominio) return e.message;
  throw e;
}

const texto = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Una opción por línea: "Mañana (8–12)" → { valor: "manana_8_12", etiqueta }. */
function opcionesDeLineas(v: string) {
  return v
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((etiqueta) => ({ valor: C.slugOpcion(etiqueta), etiqueta }));
}

export async function agregarPreguntaExtraAccion(_p: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const { actor } = await getActor();
  try {
    await C.agregarPreguntaExtra(actor, texto(fd, "plazaId"), {
      texto: texto(fd, "texto"),
      ayuda: texto(fd, "ayuda") || undefined,
      tipo: texto(fd, "tipo") as C.TipoPregunta,
      opciones: opcionesDeLineas(texto(fd, "opciones")),
      obligatoria: fd.get("obligatoria") === "on",
    });
  } catch (e) {
    return { error: mensajeError(e) };
  }
  refresh();
  return { ok: true };
}

export async function eliminarPreguntaExtraAccion(fd: FormData) {
  const { actor } = await getActor();
  await C.eliminarPreguntaExtra(actor, texto(fd, "preguntaId"));
  refresh();
}

/** El editor envía la evaluación completa como JSON en el campo "datos". */
export async function guardarEvaluacionAccion(_p: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const { actor } = await getActor();
  const plazaId = texto(fd, "plazaId");
  const evaluacionId = texto(fd, "evaluacionId") || undefined;
  let datos: C.EvaluacionInput;
  try {
    datos = JSON.parse(texto(fd, "datos"));
  } catch {
    return { error: "Datos inválidos" };
  }
  try {
    await C.guardarEvaluacion(actor, plazaId, datos, { evaluacionId });
  } catch (e) {
    return { error: mensajeError(e) };
  }
  redirect(`/plazas/${plazaId}/configuracion`);
}

export async function eliminarEvaluacionAccion(fd: FormData) {
  const { actor } = await getActor();
  await C.eliminarEvaluacion(actor, texto(fd, "evaluacionId"));
  refresh();
}

export async function adjuntarArchivosAccion(_p: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const { actor } = await getActor();
  try {
    await C.adjuntarArchivosEvaluacion(actor, texto(fd, "evaluacionId"), fd.getAll("archivos").filter(hayArchivo));
  } catch (e) {
    return { error: mensajeError(e) };
  }
  refresh();
  return { ok: true };
}

export async function quitarArchivoAccion(fd: FormData) {
  const { actor } = await getActor();
  await C.quitarArchivoEvaluacion(actor, texto(fd, "evaluacionId"), texto(fd, "archivoId"));
  refresh();
}
