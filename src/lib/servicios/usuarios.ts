/**
 * Gestión de usuarios (solo RRHH) y cambio de contraseña propio.
 */
import "server-only";
import { and, asc, eq, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { db, schema as s } from "@/lib/db";
import { ErrorDominio, validar, type Actor, type Tx } from "./plazas";

function soloAdmin(actor: Actor) {
  if (actor.rol !== "admin") throw new ErrorDominio("prohibido", "Solo RRHH puede gestionar usuarios");
}

const Password = z
  .string()
  .min(10, "La contraseña debe tener al menos 10 caracteres")
  .max(200)
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "La contraseña debe incluir letras y números");

const DatosUsuario = z.object({
  nombre: z.string().trim().min(3, "Nombre muy corto").max(160),
  rol: z.enum(s.rolUsuario.enumValues),
  areaId: z.uuid().nullable(),
  cargo: z.string().trim().max(160).nullable(),
});

const NuevoUsuario = DatosUsuario.extend({
  email: z.email("Correo inválido").trim().toLowerCase().max(255),
  password: Password,
});

async function auditar(tx: Tx, actor: Actor, accion: string, entidadId: string, detalle?: unknown) {
  await tx.insert(s.auditoria).values({ usuarioId: actor.id, canal: "panel", accion, entidad: "usuario", entidadId, detalle: detalle ?? null });
}

/** Cierra sesiones y revoca tokens de Claude (al desactivar o cambiar contraseña). */
async function cortarAccesos(tx: Tx, usuarioId: string) {
  await tx.delete(s.sesiones).where(eq(s.sesiones.usuarioId, usuarioId));
  await tx
    .update(s.tokensApi)
    .set({ revocadoEn: new Date() })
    .where(and(eq(s.tokensApi.usuarioId, usuarioId), isNull(s.tokensApi.revocadoEn)));
}

export async function listarUsuarios(actor: Actor) {
  soloAdmin(actor);
  return db
    .select({
      id: s.usuarios.id,
      nombre: s.usuarios.nombre,
      email: s.usuarios.email,
      rol: s.usuarios.rol,
      cargo: s.usuarios.cargo,
      areaId: s.usuarios.areaId,
      area: s.areas.nombre,
      activo: s.usuarios.activo,
      ultimoAcceso: s.usuarios.ultimoAcceso,
      tienePassword: sql<boolean>`${s.usuarios.passwordHash} is not null`,
    })
    .from(s.usuarios)
    .leftJoin(s.areas, eq(s.areas.id, s.usuarios.areaId))
    .orderBy(asc(s.usuarios.activo), asc(s.usuarios.nombre));
}

export async function listarAreas() {
  return db.select({ id: s.areas.id, nombre: s.areas.nombre }).from(s.areas).where(eq(s.areas.activa, true)).orderBy(asc(s.areas.nombre));
}

export async function crearUsuario(actor: Actor, input: z.input<typeof NuevoUsuario>) {
  soloAdmin(actor);
  const d = validar(NuevoUsuario, input);
  if (d.rol === "user" && !d.areaId) throw new ErrorDominio("invalido", "Un solicitante necesita un área");
  const passwordHash = await hashPassword(d.password);
  return db.transaction(async (tx) => {
    const [existe] = await tx.select({ id: s.usuarios.id }).from(s.usuarios).where(eq(sql`lower(${s.usuarios.email})`, d.email));
    if (existe) throw new ErrorDominio("invalido", "Ya existe un usuario con ese correo");
    const [u] = await tx
      .insert(s.usuarios)
      .values({ email: d.email, nombre: d.nombre, rol: d.rol, areaId: d.areaId, cargo: d.cargo || null, passwordHash })
      .returning({ id: s.usuarios.id });
    await auditar(tx, actor, "crear", u.id, { email: d.email, rol: d.rol });
    return u;
  });
}

export async function editarUsuario(actor: Actor, usuarioId: string, input: z.input<typeof DatosUsuario> & { activo: boolean }) {
  soloAdmin(actor);
  const d = validar(DatosUsuario.extend({ activo: z.boolean() }), input);
  if (d.rol === "user" && !d.areaId) throw new ErrorDominio("invalido", "Un solicitante necesita un área");
  if (usuarioId === actor.id && (d.rol !== "admin" || !d.activo)) {
    throw new ErrorDominio("invalido", "No puedes quitarte el rol de RRHH ni desactivarte a ti mismo");
  }
  return db.transaction(async (tx) => {
    const [antes] = await tx.select().from(s.usuarios).where(eq(s.usuarios.id, usuarioId)).limit(1);
    if (!antes) throw new ErrorDominio("no_encontrado", "Usuario no encontrado");
    // Debe quedar al menos un RRHH activo.
    if (antes.rol === "admin" && (d.rol !== "admin" || !d.activo)) {
      const [{ otros }] = await tx
        .select({ otros: sql<number>`count(*)::int` })
        .from(s.usuarios)
        .where(and(eq(s.usuarios.rol, "admin"), eq(s.usuarios.activo, true), ne(s.usuarios.id, usuarioId)));
      if (otros === 0) throw new ErrorDominio("invalido", "Debe quedar al menos un usuario de RRHH activo");
    }
    await tx
      .update(s.usuarios)
      .set({ nombre: d.nombre, rol: d.rol, areaId: d.areaId, cargo: d.cargo || null, activo: d.activo })
      .where(eq(s.usuarios.id, usuarioId));
    if (antes.activo && !d.activo) await cortarAccesos(tx, usuarioId);
    await auditar(tx, actor, "editar", usuarioId, { rol: d.rol, activo: d.activo, areaId: d.areaId });
  });
}

export async function restablecerPassword(actor: Actor, usuarioId: string, password: string) {
  soloAdmin(actor);
  const p = validar(Password, password);
  const hash = await hashPassword(p);
  return db.transaction(async (tx) => {
    const r = await tx.update(s.usuarios).set({ passwordHash: hash }).where(eq(s.usuarios.id, usuarioId)).returning({ id: s.usuarios.id });
    if (r.length === 0) throw new ErrorDominio("no_encontrado", "Usuario no encontrado");
    if (usuarioId !== actor.id) await tx.delete(s.sesiones).where(eq(s.sesiones.usuarioId, usuarioId));
    await auditar(tx, actor, "restablecer_password", usuarioId);
  });
}

export async function cambiarMiPassword(usuarioId: string, actual: string, nueva: string) {
  const p = validar(Password, nueva);
  const [u] = await db.select({ hash: s.usuarios.passwordHash }).from(s.usuarios).where(eq(s.usuarios.id, usuarioId));
  if (!u || !(await verifyPassword(actual, u.hash))) throw new ErrorDominio("invalido", "La contraseña actual no es correcta");
  if (actual === p) throw new ErrorDominio("invalido", "La nueva contraseña debe ser distinta");
  await db.transaction(async (tx) => {
    await tx.update(s.usuarios).set({ passwordHash: await hashPassword(p) }).where(eq(s.usuarios.id, usuarioId));
    await tx.insert(s.auditoria).values({ usuarioId, canal: "panel", accion: "cambiar_password", entidad: "usuario", entidadId: usuarioId });
  });
}
