"use client";

import { useActionState, useRef, useState } from "react";
import { agregarPreguntaExtraAccion } from "@/app/actions/configuracion";
import { claseInput } from "@/components/formularios/campo-pregunta";
import { TIPO_PREGUNTA } from "@/lib/etiquetas";

const TIPOS = Object.entries(TIPO_PREGUNTA).filter(([t]) => t !== "archivo");

export function PreguntaExtraForm({ plazaId }: { plazaId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [tipo, setTipo] = useState("texto_corto");
  const [estado, accion, pendiente] = useActionState(async (prev: Awaited<ReturnType<typeof agregarPreguntaExtraAccion>>, fd: FormData) => {
    const r = await agregarPreguntaExtraAccion(prev, fd);
    if (r?.ok) {
      ref.current?.reset();
      setTipo("texto_corto");
    }
    return r;
  }, undefined);
  const conOpciones = tipo === "opcion_unica" || tipo === "opcion_multiple";

  return (
    <form ref={ref} action={accion} className="space-y-3 rounded-lg bg-zinc-50 p-4">
      <input type="hidden" name="plazaId" value={plazaId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-zinc-600">Pregunta</span>
          <input name="texto" required minLength={3} maxLength={500} placeholder="Ej.: ¿Tienes experiencia con Meta Ads?" className={claseInput} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-600">Tipo de respuesta</span>
          <select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className={claseInput}>
            {TIPOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      {conOpciones && (
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-600">Opciones (una por línea)</span>
          <textarea name="opciones" rows={3} required className={claseInput} />
        </label>
      )}
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-zinc-600">Ayuda (opcional)</span>
        <input name="ayuda" maxLength={500} className={claseInput} />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input type="checkbox" name="obligatoria" className="h-4 w-4 accent-indigo-600" /> Obligatoria
        </label>
        <button disabled={pendiente} className="ml-auto rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60">
          Agregar pregunta
        </button>
      </div>
      {estado?.error && <p role="alert" className="text-sm text-rose-700">{estado.error}</p>}
    </form>
  );
}
