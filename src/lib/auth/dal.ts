import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { leerSesion } from "./session";

export type Rol = "admin" | "user";
export type UsuarioActual = NonNullable<Awaited<ReturnType<typeof leerSesion>>>;

/** Usuario autenticado (memorizado por render). Redirige a /login si no hay sesión válida. */
export const getUsuarioActual = cache(async (): Promise<UsuarioActual> => {
  const usuario = await leerSesion();
  if (!usuario) redirect("/login");
  return usuario;
});

/** Para páginas solo de RRHH. */
export async function requerirAdmin(): Promise<UsuarioActual> {
  const usuario = await getUsuarioActual();
  if (usuario.rol !== "admin") redirect("/");
  return usuario;
}

/** Usuario actual en la forma que esperan los servicios de dominio. */
export async function getActor() {
  const u = await getUsuarioActual();
  return { usuario: u, actor: { id: u.id, rol: u.rol, areaId: u.areaId } as const };
}
