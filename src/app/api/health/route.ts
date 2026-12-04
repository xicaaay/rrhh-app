import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * Sonda de Cloud Run (arranque). Pública y sin datos sensibles: confirma que el
 * proceso responde y que la base de datos está accesible.
 */
export async function GET(): Promise<Response> {
  const inicio = Date.now();
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, db: "ok", ms: Date.now() - inicio, revision: process.env.K_REVISION ?? null });
  } catch {
    return Response.json({ ok: false, db: "error" }, { status: 503 });
  }
}
