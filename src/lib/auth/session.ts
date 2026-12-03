import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { db, schema as s } from "@/lib/db";
import { COOKIE_SESION, DURACION_SESION_MS } from "./constantes";
import { generarToken, hashToken } from "./tokens";

export async function crearSesion(usuarioId: string) {
  const token = generarToken();
  const expiraEn = new Date(Date.now() + DURACION_SESION_MS);
  const h = await headers();

  await db.insert(s.sesiones).values({
    usuarioId,
    tokenHash: hashToken(token),
    expiraEn,
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    userAgent: h.get("user-agent"),
  });
  await db.update(s.usuarios).set({ ultimoAcceso: new Date() }).where(eq(s.usuarios.id, usuarioId));

  (await cookies()).set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiraEn,
  });
}

/** Devuelve el usuario de la sesión vigente o null. Consulta la base (verificación real). */
export async function leerSesion() {
  const token = (await cookies()).get(COOKIE_SESION)?.value;
  if (!token) return null;

  const [fila] = await db
    .select({
      id: s.usuarios.id,
      nombre: s.usuarios.nombre,
      email: s.usuarios.email,
      rol: s.usuarios.rol,
      cargo: s.usuarios.cargo,
      areaId: s.usuarios.areaId,
    })
    .from(s.sesiones)
    .innerJoin(s.usuarios, eq(s.usuarios.id, s.sesiones.usuarioId))
    .where(
      and(
        eq(s.sesiones.tokenHash, hashToken(token)),
        gt(s.sesiones.expiraEn, sql`now()`),
        eq(s.usuarios.activo, true),
      ),
    )
    .limit(1);

  return fila ?? null;
}

export async function cerrarSesion() {
  const store = await cookies();
  const token = store.get(COOKIE_SESION)?.value;
  if (token) await db.delete(s.sesiones).where(eq(s.sesiones.tokenHash, hashToken(token)));
  store.delete(COOKIE_SESION);
}
