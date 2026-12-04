"use client";

import { useActionState, useState } from "react";
import { crearTokenAccion } from "@/app/actions/tokens";

export function CrearToken({ urlMcp }: { urlMcp: string }) {
  const [estado, accion, pendiente] = useActionState(crearTokenAccion, undefined);
  const [copiado, setCopiado] = useState<string | null>(null);

  const copiar = async (texto: string, que: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(que);
      setTimeout(() => setCopiado(null), 2000);
    } catch {
      /* el usuario puede seleccionar y copiar manualmente */
    }
  };

  const comando = estado?.token
    ? `claude mcp add --transport http rrhh ${urlMcp} --header "Authorization: Bearer ${estado.token}"`
    : null;

  return (
    <div className="space-y-4">
      <form action={accion} className="flex flex-col gap-2 sm:flex-row">
        <input
          name="nombre" required minLength={2} maxLength={120}
          placeholder='Nombre del dispositivo, ej. "Claude Desktop – laptop"'
          className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
        <button disabled={pendiente} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {pendiente ? "Generando…" : "Generar token"}
        </button>
      </form>
      {estado?.error && <p className="text-sm text-rose-700">{estado.error}</p>}

      {estado?.token && comando && (
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm font-medium text-emerald-900">
            Token creado. Cópialo ahora: por seguridad no se volverá a mostrar.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 overflow-x-auto whitespace-nowrap rounded-lg bg-white px-3 py-2 font-mono text-xs text-zinc-800 ring-1 ring-emerald-200">
              {estado.token}
            </code>
            <button type="button" onClick={() => copiar(estado.token!, "token")} className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100">
              {copiado === "token" ? "Copiado" : "Copiar"}
            </button>
          </div>
          <p className="text-xs text-emerald-900">Comando para Claude Code (en tu terminal):</p>
          <div className="flex items-start gap-2">
            <code className="flex-1 overflow-x-auto whitespace-pre rounded-lg bg-white px-3 py-2 font-mono text-xs text-zinc-800 ring-1 ring-emerald-200">
              {comando}
            </code>
            <button type="button" onClick={() => copiar(comando, "comando")} className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100">
              {copiado === "comando" ? "Copiado" : "Copiar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
