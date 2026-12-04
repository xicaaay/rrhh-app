"use client";

import { useState } from "react";

type Metodo = "conector" | "comando" | "code" | "desktop";

const METODOS: { id: Metodo; label: string }[] = [
  { id: "conector", label: "App de Claude (conector)" },
  { id: "comando", label: "Claude Code (comando)" },
  { id: "code", label: "Claude Code (.mcp.json)" },
  { id: "desktop", label: "Claude Desktop (archivo)" },
];

/** Valor con botón de copiar, para los campos del formulario de Claude. */
function Copiable({ valor, secreto }: { valor: string; secreto?: boolean }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <span className="mt-1 flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-md bg-white px-2 py-1 font-mono text-xs text-zinc-800 ring-1 ring-zinc-200" title={secreto ? undefined : valor}>
        {valor}
      </code>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(valor);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2000);
          } catch {
            /* copiar a mano */
          }
        }}
        className="shrink-0 rounded-md bg-white px-2 py-1 text-xs font-medium text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50"
      >
        {copiado ? "Copiado" : "Copiar"}
      </button>
    </span>
  );
}

function PasosConector({ urlMcp, token }: { urlMcp: string; token?: string }) {
  const publica = urlMcp.startsWith("https://");
  return (
    <div className="space-y-3 text-sm text-zinc-700">
      {!publica && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Este método funciona cuando el sistema esté publicado con <strong>https</strong>: la app de Claude se conecta desde
          internet y no puede llegar a <code className="font-mono">{new URL(urlMcp).host}</code>. Mientras tanto usa Claude Code.
        </p>
      )}
      <ol className="list-decimal space-y-3 pl-5">
        <li>
          En la app de Claude (web o escritorio) ve a <strong>Plugins</strong> → <strong>Agregar</strong> →{" "}
          <strong>Agregar conector personalizado</strong>.
        </li>
        <li>
          En <strong>URL del servidor</strong> pega esta dirección y pulsa <strong>Continuar</strong>:
          <Copiable valor={urlMcp} />
        </li>
        <li>
          En <strong>Nombre</strong> escribe:
          <Copiable valor="RRHH" />
        </li>
        <li>
          En <strong>Método de inicio de sesión</strong> elige <strong>Clave de API</strong> y pega tu token:
          {token ? <Copiable valor={token} secreto /> : <span className="mt-1 block text-xs text-zinc-500">(el token que generaste en el paso 1)</span>}
        </li>
        <li>
          Pulsa <strong>Agregar</strong>. En un chat nuevo, actívalo desde el menú de herramientas y pídele algo como “¿qué plazas tengo?”.
        </li>
      </ol>
      <details className="rounded-lg bg-white/70 px-3 py-2 text-xs text-zinc-600 ring-1 ring-zinc-200">
        <summary className="cursor-pointer font-medium text-zinc-700">Si no aparece “Clave de API”</summary>
        <p className="mt-2">
          Deja <strong>Sin inicio de sesión</strong> y en <strong>Otras opciones</strong> agrega un encabezado: en{" "}
          <strong>Nombre del encabezado</strong> elige <code className="font-mono">x-api-key</code> y en <strong>Valor</strong> pega tu token.
        </p>
      </details>
    </div>
  );
}

/**
 * Formas de agregar el servidor MCP. Con `token` los textos ya lo incluyen;
 * sin él muestran el marcador <tu token>.
 */
export function InstruccionesConexion({ urlMcp, token }: { urlMcp: string; token?: string }) {
  const [metodo, setMetodo] = useState<Metodo>("conector");
  const [copiado, setCopiado] = useState(false);
  const t = token ?? "<tu token>";
  const esLocal = /^http:\/\/(localhost|127\.0\.0\.1)/.test(urlMcp);
  const esHttp = urlMcp.startsWith("http://");

  const bloques: Record<Exclude<Metodo, "conector">, { pasos: React.ReactNode; codigo: string }> = {
    comando: {
      pasos: <p>Abre una terminal y ejecuta:</p>,
      codigo: `claude mcp add --transport http rrhh ${urlMcp} --header "Authorization: Bearer ${t}"`,
    },
    code: {
      pasos: (
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            En la carpeta de tu proyecto crea (o abre) el archivo <code className="font-mono">.mcp.json</code>.
          </li>
          <li>Pega lo siguiente (si ya tiene otros servidores, agrega solo el bloque <code className="font-mono">&quot;rrhh&quot;</code> dentro de <code className="font-mono">mcpServers</code>).</li>
          <li>Abre Claude Code en esa carpeta y aprueba el servidor cuando te lo pregunte. Verifícalo con <code className="font-mono">/mcp</code>.</li>
        </ol>
      ),
      codigo: JSON.stringify(
        { mcpServers: { rrhh: { type: "http", url: urlMcp, headers: { Authorization: `Bearer ${t}` } } } },
        null,
        2,
      ),
    },
    desktop: {
      pasos: (
        <ol className="list-decimal space-y-1 pl-5">
          <li>Necesitas Node.js instalado (se usa el puente <code className="font-mono">mcp-remote</code>).</li>
          <li>
            En Claude Desktop ve a <span className="font-medium">Configuración → Desarrollador → Editar configuración</span>; se abre{" "}
            <code className="font-mono">claude_desktop_config.json</code>.
          </li>
          <li>Pega lo siguiente (si ya tiene otros servidores, agrega solo el bloque <code className="font-mono">&quot;rrhh&quot;</code>).</li>
          <li>Guarda el archivo y reinicia Claude Desktop por completo.</li>
        </ol>
      ),
      codigo: JSON.stringify(
        {
          mcpServers: {
            rrhh: {
              command: "npx",
              args: ["-y", "mcp-remote", urlMcp, "--header", "Authorization:${AUTH_HEADER}", ...(esHttp && !esLocal ? ["--allow-http"] : [])],
              env: { AUTH_HEADER: `Bearer ${t}` },
            },
          },
        },
        null,
        2,
      ),
    },
  };
  const actual = metodo === "conector" ? null : bloques[metodo];

  const copiar = async () => {
    try {
      if (!actual) return;
      await navigator.clipboard.writeText(actual.codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* se puede seleccionar y copiar a mano */
    }
  };

  return (
    <div className="space-y-3">
      <div role="tablist" className="flex flex-wrap gap-1 rounded-lg bg-zinc-100 p-1">
        {METODOS.map((m) => (
          <button
            key={m.id} type="button" role="tab" aria-selected={metodo === m.id}
            onClick={() => { setMetodo(m.id); setCopiado(false); }}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              metodo === m.id ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {actual ? (
        <>
          <div className="space-y-2 text-sm text-zinc-700">{actual.pasos}</div>
          <div className="flex items-start gap-2">
            <code className="flex-1 overflow-x-auto whitespace-pre rounded-lg bg-white px-3 py-2 font-mono text-xs text-zinc-800 ring-1 ring-zinc-200">
              {actual.codigo}
            </code>
            <button type="button" onClick={copiar} className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-50">
              {copiado ? "Copiado" : "Copiar"}
            </button>
          </div>
        </>
      ) : (
        <PasosConector urlMcp={urlMcp} token={token} />
      )}
      {!token && actual && <p className="text-xs text-zinc-500">Reemplaza &lt;tu token&gt; por el que generaste en el paso 1.</p>}
    </div>
  );
}
