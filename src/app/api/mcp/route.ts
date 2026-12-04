/**
 * Endpoint MCP (Streamable HTTP, sin estado).
 * Autenticación con el token creado en /conectar-claude (rrhh_xxx), en cualquiera de:
 *   Authorization: Bearer rrhh_xxx   (Claude Code, mcp-remote)
 *   Authorization: rrhh_xxx
 *   x-api-key / api-key / x-api-token / x-auth-token: rrhh_xxx   (conector personalizado de la app de Claude)
 */
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { crearServidorMcp } from "@/lib/mcp/servidor";
import { autenticarToken } from "@/lib/servicios/tokens";

function noAutorizado() {
  return Response.json(
    { jsonrpc: "2.0", error: { code: -32001, message: "Token inválido, vencido o revocado" }, id: null },
    { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="rrhh"' } },
  );
}

const ENCABEZADOS_CLAVE = ["x-api-key", "api-key", "x-api-token", "x-auth-token"];

function leerToken(h: Headers) {
  const auth = h.get("authorization")?.trim();
  if (auth) return auth.replace(/^Bearer\s+/i, "").trim();
  for (const nombre of ENCABEZADOS_CLAVE) {
    const valor = h.get(nombre)?.trim();
    if (valor) return valor.replace(/^Bearer\s+/i, "").trim();
  }
  return undefined;
}

async function manejar(req: Request) {
  const token = leerToken(req.headers);
  const usuario = await autenticarToken(token);
  if (!usuario) return noAutorizado();

  // Sin estado: un servidor + transporte por petición, ligado a este usuario.
  const server = crearServidorMcp(usuario);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    // La respuesta JSON ya está construida; liberamos recursos.
    void server.close();
  }
}

export const POST = manejar;
export const GET = manejar;
export const DELETE = manejar;
