/**
 * Envío de correos con Resend (API HTTP) y registro en la tabla `correos`.
 * Sin RESEND_API_KEY (desarrollo) el correo se registra y se imprime en la
 * consola del servidor, pero no se envía. Un fallo de correo nunca rompe la
 * acción que lo originó: se registra como "fallido".
 */
import "server-only";
import { desc, eq } from "drizzle-orm";
import { appUrl } from "@/lib/auth/enlace-candidato";
import { db, schema as s } from "@/lib/db";

export type TipoCorreo = (typeof s.tipoCorreo.enumValues)[number];

export type Correo = {
  tipo: TipoCorreo;
  para: string;
  asunto: string;
  /** Saludo / título dentro del correo. */
  titulo: string;
  parrafos: string[];
  boton?: { texto: string; url: string };
  refs?: { plazaId?: string; postulacionId?: string; asignacionId?: string };
};

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const NOMBRE_EMPRESA = () => process.env.EMPRESA_NOMBRE ?? "Code";
/** Color de marca (logo). */
const MARCA = "#7301d8";

/**
 * Encabezado del correo: el logo solo si la app tiene URL pública (https);
 * en local los clientes de correo no pueden cargar la imagen.
 */
function encabezado() {
  const base = appUrl();
  if (base.startsWith("https://")) {
    return `<img src="${esc(base)}/logo.png" alt="${esc(NOMBRE_EMPRESA())}" width="140" style="display:block;width:140px;height:auto;margin:0 0 20px;border:0">`;
  }
  return `<p style="margin:0 0 4px;font-size:12px;font-weight:600;color:${MARCA};text-transform:uppercase;letter-spacing:.04em">${esc(NOMBRE_EMPRESA())}</p>`;
}

export function renderCorreo(c: Pick<Correo, "titulo" | "parrafos" | "boton">) {
  const parrafos = c.parrafos
    .map((p) => `<p style="margin:0 0 14px;line-height:1.55">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const boton = c.boton
    ? `<p style="margin:22px 0"><a href="${esc(c.boton.url)}" style="background:${MARCA};color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;display:inline-block">${esc(c.boton.texto)}</a></p>
       <p style="margin:0 0 14px;font-size:12px;color:#71717a">Si el botón no funciona, copia este enlace: ${esc(c.boton.url)}</p>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#18181b">
  <div style="max-width:560px;margin:0 auto;padding:28px 16px">
    <div style="background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:28px">
      ${encabezado()}
      <h1 style="margin:0 0 18px;font-size:20px">${esc(c.titulo)}</h1>
      ${parrafos}${boton}
    </div>
    <p style="margin:14px 0 0;text-align:center;font-size:11px;color:#a1a1aa">Correo automático del sistema de reclutamiento.</p>
  </div></body></html>`;
  const texto = [c.titulo, "", ...c.parrafos, ...(c.boton ? ["", `${c.boton.texto}: ${c.boton.url}`] : [])].join("\n");
  return { html, texto };
}

export async function enviarCorreo(c: Correo) {
  let correoId: string | undefined;
  try {
    const [fila] = await db
      .insert(s.correos)
      .values({
        tipo: c.tipo,
        destinatario: c.para,
        asunto: c.asunto.slice(0, 300),
        plazaId: c.refs?.plazaId,
        postulacionId: c.refs?.postulacionId,
        asignacionId: c.refs?.asignacionId,
      })
      .returning({ id: s.correos.id });
    correoId = fila.id;

    const { html, texto } = renderCorreo(c);
    const apiKey = process.env.RESEND_API_KEY;

    if (!apiKey) {
      console.info(`\n[correo · sin enviar: falta RESEND_API_KEY] → ${c.para}\nAsunto: ${c.asunto}\n${texto}\n`);
      await db
        .update(s.correos)
        .set({ error: "No enviado: RESEND_API_KEY no configurada (modo desarrollo)" })
        .where(eq(s.correos.id, correoId));
      return { id: correoId, enviado: false };
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM ?? "RRHH <onboarding@resend.dev>",
        to: [c.para],
        subject: c.asunto,
        html,
        text: texto,
        ...(process.env.RESEND_REPLY_TO && { reply_to: process.env.RESEND_REPLY_TO }),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const cuerpo = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok || !cuerpo.id) throw new Error(cuerpo.message ?? `Resend respondió ${res.status}`);

    await db
      .update(s.correos)
      .set({ resendId: cuerpo.id, estado: "enviado", ultimoEventoEn: new Date() })
      .where(eq(s.correos.id, correoId));
    return { id: correoId, enviado: true };
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : String(e);
    console.error(`[correo] no se pudo enviar "${c.asunto}" a ${c.para}:`, mensaje);
    if (correoId) {
      await db
        .update(s.correos)
        .set({ estado: "fallido", error: mensaje.slice(0, 1000) })
        .where(eq(s.correos.id, correoId))
        .catch(() => {});
    }
    return { id: correoId, enviado: false };
  }
}

/** Últimos correos registrados (vista RRHH). */
export async function listarCorreos(limite = 100) {
  return db
    .select({
      id: s.correos.id,
      tipo: s.correos.tipo,
      estado: s.correos.estado,
      destinatario: s.correos.destinatario,
      asunto: s.correos.asunto,
      error: s.correos.error,
      creadoEn: s.correos.creadoEn,
      ultimoEventoEn: s.correos.ultimoEventoEn,
      plazaCodigo: s.plazas.codigo,
      postulacionId: s.correos.postulacionId,
    })
    .from(s.correos)
    .leftJoin(s.plazas, eq(s.plazas.id, s.correos.plazaId))
    .orderBy(desc(s.correos.creadoEn))
    .limit(limite);
}

// ─── Webhook de Resend ─────────────────────────────────────────────────────

type EstadoCorreo = (typeof s.estadoCorreo.enumValues)[number];

const EVENTO_A_ESTADO: Record<string, EstadoCorreo> = {
  "email.sent": "enviado",
  "email.delivered": "entregado",
  "email.delivery_delayed": "retrasado",
  "email.opened": "abierto",
  "email.clicked": "clic",
  "email.bounced": "rebotado",
  "email.complained": "queja",
  "email.failed": "fallido",
};

/** Los eventos pueden llegar desordenados: no bajar de "abierto" a "entregado". */
const RANGO: Record<EstadoCorreo, number> = {
  en_cola: 0,
  enviado: 1,
  retrasado: 2,
  entregado: 3,
  abierto: 4,
  clic: 5,
  rebotado: 9,
  queja: 9,
  fallido: 9,
};

export async function registrarEventoResend(evento: { type: string; created_at?: string; data?: { email_id?: string } }) {
  const resendId = evento.data?.email_id;
  if (!resendId) return { ignorado: "sin email_id" };
  const [correo] = await db
    .select({ id: s.correos.id, estado: s.correos.estado })
    .from(s.correos)
    .where(eq(s.correos.resendId, resendId))
    .limit(1);
  if (!correo) return { ignorado: "correo desconocido" };

  const ocurridoEn = evento.created_at ? new Date(evento.created_at) : new Date();
  await db.insert(s.correoEventos).values({ correoId: correo.id, tipo: evento.type.slice(0, 60), payload: evento, ocurridoEn });

  const nuevo = EVENTO_A_ESTADO[evento.type];
  if (nuevo && RANGO[nuevo] >= RANGO[correo.estado]) {
    await db.update(s.correos).set({ estado: nuevo, ultimoEventoEn: ocurridoEn }).where(eq(s.correos.id, correo.id));
  }
  return { correoId: correo.id, estado: nuevo ?? correo.estado };
}
