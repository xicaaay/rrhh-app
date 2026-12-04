"use client";

import { useActionState } from "react";
import { enviarConsultaAccion } from "@/app/actions/portal";
import { claseInput } from "@/components/formularios/campo-pregunta";

export function FormularioConsulta({ token }: { token: string }) {
  const [estado, accion, pendiente] = useActionState(enviarConsultaAccion, undefined);
  return (
    <form action={accion} className="space-y-2">
      <input type="hidden" name="token" value={token} />
      <textarea name="pregunta" rows={3} required minLength={5} maxLength={3000} placeholder="Escribe tu duda…" className={claseInput} />
      {estado?.error && <p role="alert" className="text-sm text-rose-700">{estado.error}</p>}
      {estado?.ok && <p className="text-sm text-emerald-700">Enviamos tu duda. Te responderemos pronto.</p>}
      <button disabled={pendiente} className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60">
        {pendiente ? "Enviando…" : "Enviar duda"}
      </button>
    </form>
  );
}
