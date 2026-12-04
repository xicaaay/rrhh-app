/**
 * Tokens personales para conectar Claude (MCP). El token en claro solo se
 * devuelve al crearlo; en la base vive su hash SHA-256.
 */
import "server-only";
import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { generarToken, hashToken } from "@/lib/auth/tokens";
import { db, schema as s } from "@/lib/db";
import { ErrorDominio } from "./plazas";

const PREFIJO = "rrhh_";
const MAX_TOKENS_ACTIVOS = 5;

export async function listarTokens(usuarioId: string) {
  return db
    .select({
      id: s.tokensApi.id,
      nombre: s.tokensApi.nombre,
      prefijo: s.tokensApi.prefijo,
      ultimoUso: s.tokensApi.ultimoUso,
      expiraEn: s.tokensApi.expiraEn,
      revocadoEn: s.tokensApi.revocadoEn,
      creadoEn: s.tokensApi.creadoEn,
    })
    .from(s.tokensApi)
    .where(eq(s.tokensApi.usuarioId, usuarioId))
    .orderBy(desc(s.tokensApi.creadoEn));
}

export async function crearToken(usuarioId: string, nombre: string, diasVigencia = 90) {
  const n = z.string().trim().min(2).max(120).safeParse(nombre);
  if (!n.success) throw new ErrorDominio("invalido", "Ponle un nombre al token (ej. \"Claude Desktop – laptop\")");

  const [{ activos }] = await db
    .select({ activos: sql<number>`count(*)::int` })
    .from(s.tokensApi)
    .where(and(eq(s.tokensApi.usuarioId, usuarioId), isNull(s.tokensApi.revocadoEn)));
  if (activos >= MAX_TOKENS_ACTIVOS) {
    throw new ErrorDominio("invalido", `Máximo ${MAX_TOKENS_ACTIVOS} tokens activos. Revoca alguno primero.`);
  }

  const token = PREFIJO + generarToken(32);
  await db.insert(s.tokensApi).values({
    usuarioId,
    nombre: n.data,
    tokenHash: hashToken(token),
    prefijo: token.slice(0, 12),
    expiraEn: new Date(Date.now() + diasVigencia * 24 * 60 * 60 * 1000),
  });
  return token;
}

export async function revocarToken(usuarioId: string, tokenId: string) {
  const [fila] = await db
    .update(s.tokensApi)
    .set({ revocadoEn: new Date() })
    .where(and(eq(s.tokensApi.id, tokenId), eq(s.tokensApi.usuarioId, usuarioId), isNull(s.tokensApi.revocadoEn)))
    .returning({ id: s.tokensApi.id });
  if (!fila) throw new ErrorDominio("no_encontrado", "Token no encontrado");
}

/** Valida un Bearer token y devuelve el usuario dueño, o null. */
export async function autenticarToken(token: string | null | undefined) {
  if (!token || !token.startsWith(PREFIJO)) return null;
  const [fila] = await db
    .select({
      tokenId: s.tokensApi.id,
      id: s.usuarios.id,
      nombre: s.usuarios.nombre,
      rol: s.usuarios.rol,
      areaId: s.usuarios.areaId,
    })
    .from(s.tokensApi)
    .innerJoin(s.usuarios, eq(s.usuarios.id, s.tokensApi.usuarioId))
    .where(
      and(
        eq(s.tokensApi.tokenHash, hashToken(token)),
        isNull(s.tokensApi.revocadoEn),
        or(isNull(s.tokensApi.expiraEn), gt(s.tokensApi.expiraEn, sql`now()`)),
        eq(s.usuarios.activo, true),
      ),
    )
    .limit(1);
  if (!fila) return null;
  await db.update(s.tokensApi).set({ ultimoUso: sql`now()` }).where(eq(s.tokensApi.id, fila.tokenId));
  return fila;
}
