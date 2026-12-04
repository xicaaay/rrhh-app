"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getActor, getUsuarioActual } from "@/lib/auth/dal";
import { ErrorDominio } from "@/lib/servicios/plazas";
import * as U from "@/lib/servicios/usuarios";
import type { ResultadoAccion } from "./plazas";

function mensajeError(e: unknown): string {
  if (e instanceof ErrorDominio) return e.message;
  throw e;
}

const texto = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

function datos(fd: FormData) {
  return {
    nombre: texto(fd, "nombre"),
    rol: texto(fd, "rol") as "admin" | "user",
    areaId: texto(fd, "areaId") || null,
    cargo: texto(fd, "cargo") || null,
  };
}

export async function crearUsuarioAccion(_p: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const { actor } = await getActor();
  let id: string;
  try {
    ({ id } = await U.crearUsuario(actor, { ...datos(fd), email: texto(fd, "email"), password: String(fd.get("password") ?? "") }));
  } catch (e) {
    return { error: mensajeError(e) };
  }
  redirect(`/usuarios/${id}`);
}

export async function editarUsuarioAccion(_p: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const { actor } = await getActor();
  try {
    await U.editarUsuario(actor, texto(fd, "usuarioId"), { ...datos(fd), activo: fd.get("activo") === "on" });
  } catch (e) {
    return { error: mensajeError(e) };
  }
  refresh();
  return { ok: true };
}

export async function restablecerPasswordAccion(_p: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const { actor } = await getActor();
  try {
    await U.restablecerPassword(actor, texto(fd, "usuarioId"), String(fd.get("password") ?? ""));
  } catch (e) {
    return { error: mensajeError(e) };
  }
  return { ok: true };
}

export async function cambiarMiPasswordAccion(_p: ResultadoAccion, fd: FormData): Promise<ResultadoAccion> {
  const u = await getUsuarioActual();
  if (fd.get("nueva") !== fd.get("confirmar")) return { error: "Las contraseñas nuevas no coinciden" };
  try {
    await U.cambiarMiPassword(u.id, String(fd.get("actual") ?? ""), String(fd.get("nueva") ?? ""));
  } catch (e) {
    return { error: mensajeError(e) };
  }
  return { ok: true };
}
