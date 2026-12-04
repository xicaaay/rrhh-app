"use client";

import { startTransition, useActionState, useCallback, useEffect, useRef, useState } from "react";
import { entregarEvaluacionAccion } from "@/app/actions/portal";
import { CampoPregunta, claseInput, type PreguntaUI } from "@/components/formularios/campo-pregunta";

function Cronometro({ limite, alTerminar }: { limite: string; alTerminar: () => void }) {
  const fin = new Date(limite).getTime();
  const [restante, setRestante] = useState<number | null>(null);
  const avisado = useRef(false);

  useEffect(() => {
    const tick = () => {
      const r = fin - Date.now();
      setRestante(r);
      if (r <= 0 && !avisado.current) {
        avisado.current = true;
        alTerminar();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [fin, alTerminar]);

  if (restante === null) return null;
  const seg = Math.max(0, Math.floor(restante / 1000));
  const texto = `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}`;
  return (
    <div className={`sticky top-2 z-10 ml-auto w-fit rounded-full px-4 py-1.5 text-sm font-semibold tabular-nums shadow-sm ring-1 ${seg < 120 ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-white text-zinc-700 ring-zinc-200"}`}>
      ⏱ {texto}
    </div>
  );
}

export function FormularioEvaluacion({
  token,
  asignacionId,
  preguntas,
  permiteAdjuntos,
  limite,
  cronometrada,
}: {
  token: string;
  asignacionId: string;
  preguntas: PreguntaUI[];
  permiteAdjuntos: boolean;
  limite: string | null;
  cronometrada: boolean;
}) {
  const [estado, accion, pendiente] = useActionState(entregarEvaluacionAccion, undefined);
  const ref = useRef<HTMLFormElement>(null);

  const enviar = useCallback(
    (forzado = false) => {
      if (!ref.current) return;
      if (!forzado && !ref.current.reportValidity()) return;
      const fd = new FormData(ref.current);
      startTransition(() => accion(fd));
    },
    [accion],
  );
  // Al acabarse el tiempo se envía lo que haya, aunque falten respuestas obligatorias.
  const alTerminar = useCallback(() => enviar(true), [enviar]);

  if (estado?.ok) {
    return <div className="rounded-xl bg-emerald-50 p-5 text-sm text-emerald-800">¡Listo! Recibimos tu evaluación.</div>;
  }

  return (
    <form
      ref={ref}
      noValidate={false}
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        enviar();
      }}
    >
      {cronometrada && limite && <Cronometro limite={limite} alTerminar={alTerminar} />}
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="asignacionId" value={asignacionId} />

      {preguntas.length > 0 && (
        <section className="space-y-6 rounded-xl border border-zinc-200 bg-white p-6">
          {preguntas.map((p, i) => <CampoPregunta key={p.id} numero={i + 1} pregunta={p} nombre={`p:${p.id}`} />)}
        </section>
      )}

      <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6">
        {permiteAdjuntos && (
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-zinc-800">Adjunta tu entrega</span>
            <span className="mb-2 block text-xs text-zinc-500">Hasta 5 archivos de 10 MB (PDF, Word, imagen, ZIP o texto).</span>
            <input
              type="file" name="adjuntos" multiple accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.zip,.txt"
              className="block w-full text-sm text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700"
            />
          </label>
        )}
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-zinc-800">Comentario (opcional)</span>
          <textarea name="comentario" rows={2} maxLength={5000} className={claseInput} />
        </label>
        {estado?.error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{estado.error}</p>}
        <button disabled={pendiente} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {pendiente ? "Enviando…" : "Enviar evaluación"}
        </button>
        <p className="text-xs text-zinc-400">Solo puedes enviarla una vez.</p>
      </section>
    </form>
  );
}
