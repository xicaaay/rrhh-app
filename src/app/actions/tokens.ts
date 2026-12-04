"use server";

import { refresh } from "next/cache";
import { getUsuarioActual } from "@/lib/auth/dal";
import { ErrorDominio } from "@/lib/servicios/plazas";
import { crearToken, revocarToken } from "@/lib/servicios/tokens";

export type EstadoToken = { error?: string; token?: string } | undefined;

export async function crearTokenAccion(_prev: EstadoToken, fd: FormData): Promise<EstadoToken> {
  const u = await getUsuarioActual();
  try {
    const token = await crearToken(u.id, String(fd.get("nombre") ?? ""));
    refresh();
    return { token };
  } catch (e) {
    if (e instanceof ErrorDominio) return { error: e.message };
    throw e;
  }
}

export async function revocarTokenAccion(fd: FormData) {
  const u = await getUsuarioActual();
  await revocarToken(u.id, String(fd.get("tokenId")));
  refresh();
}
