"use client";

import { useActionState, useRef } from "react";
import { adjuntarArchivosAccion } from "@/app/actions/configuracion";

export function AdjuntosForm({ evaluacionId }: { evaluacionId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [estado, accion, pendiente] = useActionState(async (prev: Awaited<ReturnType<typeof adjuntarArchivosAccion>>, fd: FormData) => {
    const r = await adjuntarArchivosAccion(prev, fd);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);
  return (
    <form ref={ref} action={accion} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="evaluacionId" value={evaluacionId} />
      <input
        type="file" name="archivos" multiple required accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.zip,.txt"
        className="text-xs text-zinc-600 file:mr-2 file:rounded-md file:border-0 file:bg-zinc-100 file:px-2 file:py-1 file:text-xs"
      />
      <button disabled={pendiente} className="rounded-md px-2 py-1 text-xs font-medium text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50 disabled:opacity-60">
        {pendiente ? "Subiendo…" : "Adjuntar"}
      </button>
      {estado?.error && <p role="alert" className="w-full text-xs text-rose-700">{estado.error}</p>}
    </form>
  );
}
