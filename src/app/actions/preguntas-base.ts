"use server";

import { refresh } from "next/cache";
import { getActor } from "@/lib/auth/dal";
import type { TipoPregunta } from "@/lib/servicios/configuracion-plaza";
import { ErrorDominio } from "@/lib/servicios/plazas";
import * as PB from "@/lib/servicios/preguntas-base";
import { opcionesDeLineas } from "@/lib/slug";
import type { ResultadoAccion } from "./plazas";

const texto = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

async function ejecutar(fn: () => Promise<unknown>): Promise<ResultadoAccion> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof ErrorDominio) return { error: e.message };
    throw e;
  }
  refresh();
  return { ok: true };
}

const datosPregunta = (fd: FormData): PB.PreguntaBaseInput => ({
  texto: texto(fd, "texto"),
  ayuda: texto(fd, "ayuda") || undefined,
  tipo: texto(fd, "tipo") as TipoPregunta,
  opciones: opcionesDeLineas(texto(fd, "opciones")),
  obligatoria: fd.get("obligatoria") === "on",
});

export async function crearPreguntaBaseAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() => PB.crearPreguntaBase(actor, datosPregunta(fd)));
}

export async function editarPreguntaBaseAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() => PB.editarPreguntaBase(actor, texto(fd, "preguntaId"), datosPregunta(fd)));
}

export async function activarPreguntaBaseAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() => PB.cambiarActivaPreguntaBase(actor, texto(fd, "preguntaId"), texto(fd, "activa") === "true"));
}

export async function moverPreguntaBaseAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() => PB.moverPreguntaBase(actor, texto(fd, "preguntaId"), texto(fd, "direccion") === "arriba" ? "arriba" : "abajo"));
}

export async function eliminarPreguntaBaseAccion(_p: ResultadoAccion, fd: FormData) {
  const { actor } = await getActor();
  return ejecutar(() => PB.eliminarPreguntaBase(actor, texto(fd, "preguntaId")));
}
