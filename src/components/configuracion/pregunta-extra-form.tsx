"use client";

import { useActionState, useRef, useState } from "react";
import { agregarPreguntaExtraAccion } from "@/app/actions/configuracion";
import { claseInput } from "@/components/formularios/campo-pregunta";
import { TIPO_PREGUNTA } from "@/lib/etiquetas";

const TIPOS = Object.entries(TIPO_PREGUNTA).filter(([t]) => t !== "archivo");

type Resultado = { error?: string; ok?: boolean } | undefined;

export type ValoresPregunta = {
  texto: string;
  ayuda: string;
  tipo: string;
  /** Etiquetas de las opciones, una por línea. */
  opciones: string;
  obligatoria: boolean;
};

/**
 * Formulario de una pregunta (texto, tipo, opciones, ayuda, obligatoria).
 * Lo usan las preguntas extra de cada plaza y las preguntas base de RRHH.
 * `estructuraFija`: el tipo y las opciones no se pueden cambiar (ya hay respuestas).
 */
export function FormPregunta({
  accion,
  ocultos = {},
  inicial,
  boton,
  estructuraFija = false,
}: {
  accion: (prev: Resultado, fd: FormData) => Promise<Resultado>;
  ocultos?: Record<string, string>;
  inicial?: ValoresPregunta;
  boton: string;
  estructuraFija?: boolean;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const tipoInicial = inicial?.tipo ?? "texto_corto";
  const [tipo, setTipo] = useState(tipoInicial);
  const [estado, act, pendiente] = useActionState(async (prev: Resultado, fd: FormData) => {
    const r = await accion(prev, fd);
    if (r?.ok && !inicial) {
      ref.current?.reset();
      setTipo(tipoInicial);
    }
    return r;
  }, undefined);
  const conOpciones = tipo === "opcion_unica" || tipo === "opcion_multiple";

  return (
    <form ref={ref} action={act} className="space-y-3 rounded-lg bg-zinc-50 p-4">
      {Object.entries(ocultos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-medium text-zinc-600">Pregunta</span>
          <input name="texto" required minLength={3} maxLength={500} defaultValue={inicial?.texto} placeholder="Ej.: ¿Tienes experiencia con Meta Ads?" className={claseInput} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-600">Tipo de respuesta</span>
          {/* Si la estructura es fija el select va deshabilitado y el valor viaja oculto. */}
          {estructuraFija && <input type="hidden" name="tipo" value={tipo} />}
          <select name={estructuraFija ? undefined : "tipo"} value={tipo} disabled={estructuraFija} onChange={(e) => setTipo(e.target.value)} className={claseInput}>
            {TIPOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      {conOpciones && (
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-600">Opciones (una por línea)</span>
          {estructuraFija && <input type="hidden" name="opciones" value={inicial?.opciones ?? ""} />}
          <textarea
            name={estructuraFija ? undefined : "opciones"} rows={3} required={!estructuraFija} readOnly={estructuraFija}
            defaultValue={inicial?.opciones} className={claseInput}
          />
        </label>
      )}
      {estructuraFija && (
        <p className="text-xs text-zinc-500">Ya tiene respuestas de candidatos: el tipo y las opciones no se pueden cambiar.</p>
      )}
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-zinc-600">Ayuda (opcional)</span>
        <input name="ayuda" maxLength={500} defaultValue={inicial?.ayuda} className={claseInput} />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input type="checkbox" name="obligatoria" defaultChecked={inicial?.obligatoria} className="h-4 w-4 accent-indigo-600" /> Obligatoria
        </label>
        <button disabled={pendiente} className="ml-auto rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60">
          {pendiente ? "Guardando…" : boton}
        </button>
      </div>
      {estado?.error && <p role="alert" className="text-sm text-rose-700">{estado.error}</p>}
    </form>
  );
}

export function PreguntaExtraForm({ plazaId }: { plazaId: string }) {
  return <FormPregunta accion={agregarPreguntaExtraAccion} ocultos={{ plazaId }} boton="Agregar pregunta" />;
}
