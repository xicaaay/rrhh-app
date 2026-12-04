"use client";

import { useActionState, useState } from "react";
import { crearTokenAccion } from "@/app/actions/tokens";
import { InstruccionesConexion } from "./instrucciones-conexion";

export function CrearToken({ urlMcp }: { urlMcp: string }) {
  const [estado, accion, pendiente] = useActionState(crearTokenAccion, undefined);
  const [copiado, setCopiado] = useState(false);
  // Token que el usuario ya confirmó haber guardado: se oculta y no vuelve a mostrarse.
  const [confirmado, setConfirmado] = useState<string | null>(null);
  const token = estado?.token && estado.token !== confirmado ? estado.token : null;

  const copiar = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* el usuario puede seleccionar y copiar manualmente */
    }
  };

  return (
    <div className="space-y-4">
      {!token && (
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
      )}
      {estado?.error && <p className="text-sm text-rose-700">{estado.error}</p>}
      {confirmado && !token && (
        <p className="text-sm text-emerald-700">Listo. El token quedó en “Tus tokens”; puedes revocarlo cuando quieras.</p>
      )}

      {token && (
        <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm font-medium text-emerald-900">
            Token creado. Cópialo ahora: por seguridad no se volverá a mostrar.
          </p>
          <div className="flex items-center gap-2">
            <code className="flex-1 overflow-x-auto whitespace-nowrap rounded-lg bg-white px-3 py-2 font-mono text-xs text-zinc-800 ring-1 ring-emerald-200">
              {token}
            </code>
            <button type="button" onClick={() => copiar(token)} className="rounded-lg bg-white px-3 py-2 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100">
              {copiado ? "Copiado" : "Copiar"}
            </button>
          </div>

          <div className="rounded-lg bg-white/60 p-3">
            <p className="mb-2 text-xs font-medium text-emerald-900">Agrega el servidor con el método que prefieras:</p>
            <InstruccionesConexion urlMcp={urlMcp} token={token} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200 pt-3">
            <p className="text-xs text-emerald-900">Cuando ya lo hayas copiado o configurado, confirma para ocultarlo.</p>
            <button
              type="button" onClick={() => setConfirmado(token)}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
            >
              Confirmar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
