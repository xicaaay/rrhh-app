"use client";

import Link from "next/link";
import { startTransition, useActionState } from "react";
import { postularAccion } from "@/app/actions/portal";
import { CampoPregunta, claseInput, type PreguntaUI } from "@/components/formularios/campo-pregunta";

export function FormularioPostulacion({
  codigo,
  fuente,
  preguntasBase,
  preguntasExtra,
}: {
  codigo: string;
  fuente?: string;
  preguntasBase: PreguntaUI[];
  preguntasExtra: PreguntaUI[];
}) {
  const [estado, accion, pendiente] = useActionState(postularAccion, undefined);

  if (estado?.url) {
    return (
      <div className="space-y-3 rounded-lg bg-emerald-50 p-5 text-sm text-emerald-900">
        <p className="text-base font-semibold">¡Recibimos tu postulación!</p>
        <p>Te enviamos un correo de confirmación con tu enlace privado. Desde ahí puedes ver el estado de tu proceso, responder evaluaciones y enviarnos dudas.</p>
        <Link href={estado.url} className="inline-block rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white hover:bg-emerald-800">
          Ver mi postulación
        </Link>
        <p className="text-xs text-emerald-800/70">Guarda este enlace; es personal y no debes compartirlo.</p>
      </div>
    );
  }

  return (
    <form
      className="space-y-6"
      // Envío manual: así React no limpia el formulario si hay un error de validación.
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => accion(fd));
      }}
    >
      <input type="hidden" name="codigo" value={codigo} />
      {fuente && <input type="hidden" name="fuente" value={fuente} />}
      {/* Campo trampa para bots */}
      <input type="text" name="sitio_web" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

      <section className="grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium text-zinc-800">Nombre completo <span className="text-rose-500">*</span></span>
          <input name="nombre" required minLength={3} maxLength={160} autoComplete="name" className={claseInput} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-zinc-800">Correo electrónico <span className="text-rose-500">*</span></span>
          <input name="email" type="email" required maxLength={255} autoComplete="email" className={claseInput} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-zinc-800">Teléfono <span className="text-rose-500">*</span></span>
          <input name="telefono" type="tel" required minLength={8} maxLength={40} autoComplete="tel" className={claseInput} />
        </label>
      </section>

      <section className="space-y-5 border-t border-zinc-100 pt-6">
        {preguntasBase.map((p) => <CampoPregunta key={p.id} pregunta={p} nombre={`base:${p.id}`} />)}
      </section>

      {preguntasExtra.length > 0 && (
        <section className="space-y-5 border-t border-zinc-100 pt-6">
          <h3 className="text-sm font-semibold text-zinc-900">Preguntas sobre el puesto</h3>
          {preguntasExtra.map((p) => <CampoPregunta key={p.id} pregunta={p} nombre={`extra:${p.id}`} />)}
        </section>
      )}

      {estado?.error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{estado.error}</p>}

      <div className="flex items-center gap-3 border-t border-zinc-100 pt-5">
        <button disabled={pendiente} className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {pendiente ? "Enviando…" : "Enviar postulación"}
        </button>
        <p className="text-xs text-zinc-400">Al enviar aceptas que usemos tus datos solo para este proceso de selección.</p>
      </div>
    </form>
  );
}
