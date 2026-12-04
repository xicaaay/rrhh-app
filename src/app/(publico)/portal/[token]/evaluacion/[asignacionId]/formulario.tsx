"use client";

import { startTransition, useActionState, useCallback, useEffect, useRef, useState } from "react";
import { entregarEvaluacionAccion } from "@/app/actions/portal";
import { CampoPregunta, claseInput, type PreguntaUI } from "@/components/formularios/campo-pregunta";

/** Avisos que se muestran cuando queda poco tiempo (en segundos). */
const AVISOS = [
  { segundos: 5 * 60, titulo: "Quedan 5 minutos", texto: "Revisa tus respuestas. Al terminar el tiempo se enviará automáticamente lo que tengas." },
  { segundos: 60, titulo: "Queda 1 minuto", texto: "Tu evaluación se enviará sola al llegar a cero." },
];

type Aviso = (typeof AVISOS)[number];

function Cronometro({ limite, alTerminar }: { limite: string; alTerminar: () => void }) {
  const fin = new Date(limite).getTime();
  const [restante, setRestante] = useState<number | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const terminado = useRef(false);
  const mostrados = useRef(new Set<number>());

  useEffect(() => {
    const tituloOriginal = document.title;
    const tick = () => {
      const r = fin - Date.now();
      setRestante(r);
      const seg = Math.floor(r / 1000);
      // Muestra cada aviso una sola vez; si se entra tarde, solo el más urgente que aplique.
      const pendiente = AVISOS.filter((a) => seg <= a.segundos && seg > 0 && !mostrados.current.has(a.segundos)).at(-1);
      if (pendiente) {
        AVISOS.filter((a) => a.segundos >= pendiente.segundos).forEach((a) => mostrados.current.add(a.segundos));
        setAviso(pendiente);
        navigator.vibrate?.(200);
      }
      if (seg <= 5 * 60 && seg > 0) {
        document.title = `⏱ ${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")} · ${tituloOriginal}`;
      }
      if (r <= 0 && !terminado.current) {
        terminado.current = true;
        document.title = tituloOriginal;
        alTerminar();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      clearInterval(id);
      document.title = tituloOriginal;
    };
  }, [fin, alTerminar]);

  if (restante === null) return null;
  const seg = Math.max(0, Math.floor(restante / 1000));
  const texto = `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}`;
  const urgente = seg <= 60;
  return (
    <>
      <div
        className={`sticky top-2 z-10 ml-auto w-fit rounded-full px-4 py-1.5 text-sm font-semibold tabular-nums shadow-sm ring-1 ${
          urgente ? "animate-pulse bg-rose-600 text-white ring-rose-700" : seg <= 300 ? "bg-rose-50 text-rose-700 ring-rose-200" : "bg-white text-zinc-700 ring-zinc-200"
        }`}
        role="timer"
        aria-live="off"
      >
        ⏱ {texto}
      </div>
      {aviso && (
        <div
          role="alert"
          className={`fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-xl p-4 shadow-lg ring-1 sm:inset-x-auto sm:right-6 ${
            aviso.segundos <= 60 ? "bg-rose-600 text-white ring-rose-700" : "bg-amber-50 text-amber-900 ring-amber-200"
          }`}
        >
          <div className="flex items-start gap-3">
            <span className="text-xl leading-none">{aviso.segundos <= 60 ? "⏰" : "⚠️"}</span>
            <div className="flex-1">
              <p className="font-semibold">{aviso.titulo}</p>
              <p className="mt-0.5 text-sm opacity-90">{aviso.texto}</p>
            </div>
            <button type="button" onClick={() => setAviso(null)} aria-label="Cerrar aviso" className="text-lg leading-none opacity-70 hover:opacity-100">×</button>
          </div>
        </div>
      )}
    </>
  );
}

export function FormularioEvaluacion({
  token,
  asignacionId,
  preguntas,
  permiteAdjuntos,
  limite,
  cronometrada,
  respuestasPrevias = {},
  archivosPrevios = [],
}: {
  token: string;
  asignacionId: string;
  preguntas: PreguntaUI[];
  permiteAdjuntos: boolean;
  limite: string | null;
  cronometrada: boolean;
  /** Respuestas de la entrega anterior (cuando RRHH reabre la evaluación). */
  respuestasPrevias?: Record<string, unknown>;
  archivosPrevios?: { id: string; nombre: string }[];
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
          {preguntas.map((p, i) => (
            <CampoPregunta key={p.id} numero={i + 1} pregunta={p} nombre={`p:${p.id}`} valor={respuestasPrevias[p.id]} />
          ))}
        </section>
      )}

      <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6">
        {permiteAdjuntos && (
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-zinc-800">Adjunta tu entrega</span>
            <span className="mb-2 block text-xs text-zinc-500">Hasta 5 archivos de 10 MB (PDF, Word, imagen, ZIP o texto).</span>
            {archivosPrevios.length > 0 && (
              <span className="mb-2 block text-xs text-zinc-600">Ya enviaste: {archivosPrevios.map((f) => f.nombre).join(", ")}. Puedes agregar más.</span>
            )}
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
