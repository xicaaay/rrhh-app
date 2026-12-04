"use client";

import { useActionState, useState } from "react";
import { cambiarEstadoPlaza, eliminarPlazaAccion } from "@/app/actions/plazas";
import { ACCION_ESTADO, MENSAJE_CIERRE } from "@/lib/etiquetas";

/** Transiciones que requieren un motivo para el solicitante. */
const CON_MOTIVO = new Set(["rechazada", "en_revision"]);
const PELIGROSAS = new Set(["rechazada", "cancelada"]);

export function AccionesPlaza({
  plazaId,
  estadoActual,
  acciones,
  puedeEliminar,
  postulantesEnProceso = 0,
}: {
  plazaId: string;
  estadoActual: string;
  acciones: string[];
  puedeEliminar: boolean;
  /** Candidatos sin respuesta final, a quienes se puede avisar del cierre. */
  postulantesEnProceso?: number;
}) {
  const [estado, accion, pendiente] = useActionState(cambiarEstadoPlaza, undefined);
  const [estadoEliminar, accionEliminar, eliminando] = useActionState(eliminarPlazaAccion, undefined);
  const [eleccion, setSeleccion] = useState<string | null>(null);
  // Tras un cambio exitoso la lista de acciones cambia y la selección se descarta sola.
  const seleccion = eleccion && acciones.includes(eleccion) ? eleccion : null;
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);

  if (acciones.length === 0 && !puedeEliminar) return null;
  // Desde "cubierta", publicar es reabrir la plaza con sus mismos candidatos.
  const reabrir = estadoActual === "cubierta";
  const etiqueta = (a: string) =>
    reabrir && a === "publicada" ? "Reabrir y publicar" : (ACCION_ESTADO[a as keyof typeof ACCION_ESTADO] ?? a);
  const requiereMotivo = seleccion !== null && CON_MOTIVO.has(seleccion);
  // Cerrar una plaza que llegó a publicarse: mensaje para quienes se postularon.
  const fuePublicada = ["publicada", "en_proceso", "aprobada"].includes(estadoActual);
  const cierre = fuePublicada && (seleccion === "cubierta" || seleccion === "cancelada") ? seleccion : null;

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
            {etiqueta(a)}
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
          {reabrir && seleccion === "publicada" && (
            <p className="text-sm text-zinc-600">
              La plaza vuelve a recibir postulaciones y conserva sus candidatos actuales. Úsalo si la contratación se cayó;
              para contratar de nuevo más adelante es mejor <strong>Duplicar</strong>.
            </p>
          )}
          {cierre && (
            <div className="space-y-2">
              <label className="block text-sm text-zinc-700">
                Mensaje para los postulantes
                <textarea
                  key={cierre} name="mensajeCierre" rows={3} required defaultValue={MENSAJE_CIERRE[cierre]}
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
                <span className="mt-1 block text-xs text-zinc-500">Se muestra en la página pública de la plaza y en el portal de cada candidato.</span>
              </label>
              {postulantesEnProceso > 0 ? (
                <label className="flex items-center gap-2 text-sm text-zinc-700">
                  <input type="checkbox" name="notificarPostulantes" defaultChecked className="h-4 w-4 accent-indigo-600" />
                  Enviarlo también por correo a {postulantesEnProceso} postulante{postulantesEnProceso === 1 ? "" : "s"} en proceso
                </label>
              ) : (
                <p className="text-xs text-zinc-500">No hay postulantes en proceso a quienes avisar por correo.</p>
              )}
            </div>
          )}
          <label className="block text-sm text-zinc-700">
            {cierre ? "Comentario interno (opcional)" : requiereMotivo ? "Motivo (lo verá el solicitante)" : "Comentario (opcional)"}
            <textarea
              name="comentario" rows={2} required={requiereMotivo}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </label>
          <button disabled={pendiente} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
            Confirmar: {etiqueta(seleccion)}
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
