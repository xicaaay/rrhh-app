import { createHash, randomBytes } from "node:crypto";

/** Token aleatorio para cookies / enlaces / MCP. */
export const generarToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

/** Solo se persiste el hash; el token en claro nunca toca la base. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
