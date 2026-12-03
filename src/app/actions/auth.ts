"use server";

import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { verifyPassword } from "@/lib/auth/password";
import { cerrarSesion, crearSesion } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";

const LoginSchema = z.object({
  email: z.email({ error: "Correo inválido" }).trim().toLowerCase(),
  password: z.string().min(1, { error: "Ingresa tu contraseña" }),
  desde: z.string().optional(),
});

export type EstadoLogin = { error?: string; email?: string } | undefined;

export async function iniciarSesion(_prev: EstadoLogin, formData: FormData): Promise<EstadoLogin> {
  const parsed = LoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    desde: formData.get("desde") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Datos inválidos" };

  const { email, password, desde } = parsed.data;
  const [usuario] = await db
    .select({ id: s.usuarios.id, passwordHash: s.usuarios.passwordHash, activo: s.usuarios.activo })
    .from(s.usuarios)
    .where(eq(sql`lower(${s.usuarios.email})`, email))
    .limit(1);

  // Mismo mensaje para usuario inexistente / contraseña errónea / inactivo.
  const ok = usuario?.activo && (await verifyPassword(password, usuario.passwordHash));
  if (!usuario || !ok) return { error: "Correo o contraseña incorrectos", email };

  await crearSesion(usuario.id);
  // Solo rutas internas para evitar redirecciones abiertas.
  redirect(desde && desde.startsWith("/") && !desde.startsWith("//") ? desde : "/");
}

export async function salir() {
  await cerrarSesion();
  redirect("/login");
}
