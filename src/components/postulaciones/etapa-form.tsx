"use client";

import { startTransition, useActionState, useState } from "react";
import { cambiarEtapaAccion } from "@/app/actions/postulaciones";
import { claseInput } from "@/components/formularios/campo-pregunta";
import { ETAPA_POSTULACION, MENSAJE_ETAPA } from "@/lib/etiquetas";

type Etapa = keyof typeof ETAPA_POSTULACION;

/**
 * Cambio de etapa con vista previa del correo. Se envía con onSubmit (no con
 * `action`) porque React reinicia el <form> tras una acción y el <select>
 * volvía visualmente a la etapa con la que cargó la página.
 */
export function EtapaForm({ postulacionId, etapaActual }: { postulacionId: string; etapaActual: Etapa }) {
  const [etapa, setEtapa] = useState<Etapa>(etapaActual);
  const [mensaje, setMensaje] = useState(MENSAJE_ETAPA[etapaActual] ?? "");
  const [notificar, setNotificar] = useState(false);
  const [estado, act, pendiente] = useActionState(cambiarEtapaAccion, undefined);

  const elegir = (e: Etapa) => {
    setEtapa(e);
    setMensaje(MENSAJE_ETAPA[e] ?? "");
    setNotificar(Boolean(MENSAJE_ETAPA[e]));
  };
  const sinCambios = etapa === etapaActual;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        startTransition(() => act(datos));
      }}
    >
      <input type="hidden" name="postulacionId" value={postulacionId} />
      <select name="etapa" value={etapa} onChange={(e) => elegir(e.target.value as Etapa)} className={claseInput}>
        {Object.entries(ETAPA_POSTULACION).map(([v, i]) => <option key={v} value={v}>{i.label}</option>)}
      </select>
      <label className="flex items-center gap-2 text-sm text-zinc-700">
        <input type="checkbox" name="notificar" checked={notificar} onChange={(e) => setNotificar(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
        Avisar al candidato por correo
      </label>
      {notificar && (
        <div>
          <textarea
            name="mensaje" rows={4} required value={mensaje} onChange={(e) => setMensaje(e.target.value)}
            placeholder="Escribe el mensaje para el candidato" className={claseInput}
          />
          <p className="mt-1 text-xs text-zinc-500">
            {MENSAJE_ETAPA[etapa] ? "Mensaje sugerido para esta etapa; puedes editarlo." : "Esta etapa no tiene mensaje sugerido: escribe uno."}
          </p>
        </div>
      )}
      <button disabled={pendiente || sinCambios} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
        {pendiente ? "Guardando…" : "Guardar etapa"}
      </button>
      {estado?.error && <p role="alert" className="text-sm text-rose-700">{estado.error}</p>}
      {estado?.ok && sinCambios && <p className="text-sm text-emerald-700">Etapa actualizada{notificar ? " y candidato avisado" : ""}.</p>}
    </form>
  );
}
