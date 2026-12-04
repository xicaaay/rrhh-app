/**
 * Tarea programada: marca evaluaciones vencidas y envía recordatorios
 * (vencen en < 24 h). Llamar cada hora con: Authorization: Bearer <CRON_SECRET>.
 */
import { timingSafeEqual } from "node:crypto";
import { procesarRecordatorios } from "@/lib/servicios/postulaciones";

function autorizado(req: Request) {
  const secreto = process.env.CRON_SECRET;
  const recibido = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!secreto || secreto.length < 16) return false;
  const a = Buffer.from(recibido);
  const b = Buffer.from(secreto);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function manejar(req: Request) {
  if (!autorizado(req)) return new Response("No autorizado", { status: 401 });
  return Response.json(await procesarRecordatorios());
}

export const GET = manejar;
export const POST = manejar;
