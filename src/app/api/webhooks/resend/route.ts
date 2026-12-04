/**
 * Webhook de Resend (firmado con Svix). Configúralo en Resend apuntando a
 * <APP_URL>/api/webhooks/resend y copia el "signing secret" en RESEND_WEBHOOK_SECRET.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { registrarEventoResend } from "@/lib/servicios/correos";

const TOLERANCIA_S = 5 * 60;

function firmaValida(cuerpo: string, h: Headers, secreto: string) {
  const id = h.get("svix-id");
  const ts = h.get("svix-timestamp");
  const firmas = h.get("svix-signature");
  if (!id || !ts || !firmas) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > TOLERANCIA_S) return false;

  const clave = Buffer.from(secreto.replace(/^whsec_/, ""), "base64");
  const esperada = createHmac("sha256", clave).update(`${id}.${ts}.${cuerpo}`).digest();
  // Formato: "v1,<base64> v1,<base64>" (puede traer varias durante la rotación del secreto).
  return firmas.split(" ").some((f) => {
    const [version, valor] = f.split(",");
    if (version !== "v1" || !valor) return false;
    const recibida = Buffer.from(valor, "base64");
    return recibida.length === esperada.length && timingSafeEqual(recibida, esperada);
  });
}

export async function POST(req: Request) {
  const secreto = process.env.RESEND_WEBHOOK_SECRET;
  if (!secreto) return new Response("Webhook no configurado", { status: 503 });
  const cuerpo = await req.text();
  if (!firmaValida(cuerpo, req.headers, secreto)) return new Response("Firma inválida", { status: 401 });

  let evento: { type?: string; created_at?: string; data?: { email_id?: string } };
  try {
    evento = JSON.parse(cuerpo);
  } catch {
    return new Response("JSON inválido", { status: 400 });
  }
  if (!evento.type) return new Response("Evento inválido", { status: 400 });
  const r = await registrarEventoResend(evento as { type: string });
  return Response.json(r);
}
