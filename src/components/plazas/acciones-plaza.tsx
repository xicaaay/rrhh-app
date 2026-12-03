"use client";

import { useActionState, useState } from "react";
import { cambiarEstadoPlaza, eliminarPlazaAccion } from "@/app/actions/plazas";
import { ACCION_ESTADO } from "@/lib/etiquetas";

/** Transiciones que requieren un motivo para el solicitante. */
const CON_MOTIVO = new Set(["rechazada", "en_revision"]);
const PELIGROSAS = new Set(["rechazada", "cancelada"]);

export function AccionesPlaza({
  plazaId,
  acciones,
  puedeEliminar,
}: {
  plazaId: string;
  acciones: string[];
  puedeEliminar: boolean;
}) {
  const [estado, accion, pendiente] = useActionState(cambiarEstadoPlaza, undefined);
  const [estadoEliminar, accionEliminar, eliminando] = useActionState(eliminarPlazaAccion, undefined);
  const [eleccion, setSeleccion] = useState<string | null>(null);
  // Tras un cambio exitoso la lista de acciones cambia y la selección se descarta sola.
  const seleccion = eleccion && acciones.includes(eleccion) ? eleccion : null;
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);

  if (acciones.length === 0 && !puedeEliminar) return null;
  const requiereMotivo = seleccion !== null && CON_MOTIVO.has(seleccion);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {acciones.map((a) => (
          <button
            key={a} type="button" onClick={() => setSeleccion(seleccion === a ? null : a)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-inset transition-colors ${
              seleccion === a
                ? "bg-indigo-600 text-white ring-indigo-600"
                : PELIGROSAS.has(a)
                  ? "text-rose-700 ring-rose-200 hover:bg-rose-50"
                  : "text-zinc-700 ring-zinc-300 hover:bg-zinc-50"
            }`}
          >
            {ACCION_ESTADO[a as keyof typeof ACCION_ESTADO] ?? a}
          </button>
        ))}
        {puedeEliminar && (
          <button
            type="button" onClick={() => setConfirmarEliminar((v) => !v)}
            className="ml-auto rounded-lg px-3 py-1.5 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-rose-700"
          >
            Eliminar
          </button>
        )}
      </div>

      {seleccion && (
        <form action={accion} className="space-y-2 rounded-lg bg-zinc-50 p-3">
          <input type="hidden" name="plazaId" value={plazaId} />
          <input type="hidden" name="estado" value={seleccion} />
          <label className="block text-sm text-zinc-700">
            {requiereMotivo ? "Motivo (lo verá el solicitante)" : "Comentario (opcional)"}
            <textarea
              name="comentario" rows={2} required={requiereMotivo}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </label>
          <button disabled={pendiente} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
            Confirmar: {ACCION_ESTADO[seleccion as keyof typeof ACCION_ESTADO]}
          </button>
        </form>
      )}

      {confirmarEliminar && (
        <form action={accionEliminar} className="flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
          <input type="hidden" name="plazaId" value={plazaId} />
          <span>La plaza dejará de mostrarse en el sistema (queda registrada en auditoría).</span>
          <button disabled={eliminando} className="rounded-lg bg-rose-600 px-3 py-1.5 font-medium text-white hover:bg-rose-700 disabled:opacity-60">
            Sí, eliminar
          </button>
        </form>
      )}

      {(estado?.error || estadoEliminar?.error) && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{estado?.error ?? estadoEliminar?.error}</p>
      )}
    </div>
  );
}
