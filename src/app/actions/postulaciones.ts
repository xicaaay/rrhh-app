"use server";

import { refresh } from "next/cache";
import { getActor } from "@/lib/auth/dal";
import { agregarNotaInterna, ErrorDominio } from "@/lib/servicios/plazas";
import * as Po from "@/lib/servicios/postulaciones";
import type { ResultadoAccion } from "./plazas";

function mensajeError(e: unknown): string {
  if (e instanceof ErrorDominio) return e.message;
  throw e;
}

const texto = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function ejecutar(fn: () => Promise<unknown>): Promise<ResultadoAccion> {
  try {
    await fn();
  } catch (e) {
    return { error: mensajeError(e) };
  }
  refresh();
  return { ok: true };
}

export async function cambiarEtapaAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() =>
    Po.cambiarEtapa(actor, texto(fd, "postulacionId"), texto(fd, "etapa") as Po.EtapaPostulacion, {
      notificar: fd.get("notificar") === "on",
      mensaje: texto(fd, "mensaje") || undefined,
    }),
  );
}

export async function asignarEvaluacionAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() => Po.asignarEvaluacion(actor, texto(fd, "postulacionId"), texto(fd, "evaluacionId")));
}

export async function calificarAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() => Po.calificarAsignacion(actor, texto(fd, "asignacionId"), Number(texto(fd, "puntaje"))));
}

export async function responderConsultaAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() => Po.responderConsulta(actor, texto(fd, "consultaId"), texto(fd, "respuesta")));
}

export async function reenviarEnlaceAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() => Po.reenviarEnlace(actor, texto(fd, "postulacionId")));
}

export async function notaCandidatoAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() =>
    agregarNotaInterna(actor, texto(fd, "plazaId"), texto(fd, "contenido"), { postulacionId: texto(fd, "postulacionId") }),
  );
}

/** Ajusta días/minutos de una evaluación asignada; si ya estaba entregada o vencida, la reabre. */
export async function reprogramarAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  const num = (k: string) => {
    const v = texto(fd, k);
    return v === "" ? null : Number(v);
  };
  return ejecutar(() =>
    Po.reprogramarAsignacion(actor, texto(fd, "asignacionId"), {
      dias: num("dias"),
      minutos: num("minutos"),
      notificar: fd.get("notificar") === "on",
    }),
  );
}
