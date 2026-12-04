import "server-only";
import { createHmac } from "node:crypto";
import { hashToken } from "./tokens";

/**
 * Enlace privado del candidato. El token se deriva con HMAC de la postulación,
 * así se puede volver a generar el mismo enlace para cada correo sin guardar
 * el token en claro (en la base solo vive su hash, en postulaciones.token_acceso_hash).
 */
function secreto() {
  const s = process.env.TOKEN_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("TOKEN_SECRET debe definirse (mínimo 32 caracteres) en producción");
  }
  return "solo-desarrollo-no-usar-en-produccion-rrhh-0000";
}

export function tokenCandidato(postulacionId: string) {
  return createHmac("sha256", secreto()).update(`postulacion:${postulacionId}`).digest("base64url");
}

export const hashTokenCandidato = (token: string) => hashToken(token);

export const appUrl = () => (process.env.APP_URL ?? "http://localhost:3002").replace(/\/$/, "");

export const urlPortal = (postulacionId: string) => `${appUrl()}/portal/${tokenCandidato(postulacionId)}`;
