"use client";

import { useActionState, useRef } from "react";
import { agregarNotaAccion } from "@/app/actions/plazas";

export function NotaInternaForm({ plazaId }: { plazaId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [estado, accion, pendiente] = useActionState(async (prev: Awaited<ReturnType<typeof agregarNotaAccion>>, fd: FormData) => {
    const r = await agregarNotaAccion(prev, fd);
    if (r?.ok) ref.current?.reset();
    return r;
  }, undefined);

  return (
    <form ref={ref} action={accion} className="space-y-2">
      <input type="hidden" name="plazaId" value={plazaId} />
      <textarea
        name="contenido" rows={3} required
        placeholder="Ej.: Priorizar experiencia en fintech. Inglés conversacional indispensable."
        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
      />
      {estado?.error && <p className="text-sm text-rose-700">{estado.error}</p>}
      <button disabled={pendiente} className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60">
        Agregar nota
      </button>
    </form>
  );
}
