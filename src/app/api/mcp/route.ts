/**
 * Endpoint MCP (Streamable HTTP, sin estado).
 * Autenticación: Authorization: Bearer rrhh_xxx  (token creado en /conectar-claude)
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

async function manejar(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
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
