"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { guardarEvaluacionAccion } from "@/app/actions/configuracion";
import { claseInput } from "@/components/formularios/campo-pregunta";
import { TIPO_EVALUACION, TIPO_PREGUNTA } from "@/lib/etiquetas";
import { slugOpcion } from "@/lib/slug";

type TipoEval = keyof typeof TIPO_EVALUACION;

export type PreguntaEditor = {
  id?: string;
  clave: string;
  texto: string;
  tipo: string;
  /** Una opción por línea; las correctas empiezan con "*". */
  opcionesTexto: string;
  /** Etiqueta → valor de las opciones ya guardadas, para no cambiar su valor al editar el texto de otras. */
  valoresOriginales?: Record<string, string>;
  respuestaEsperada: string;
  puntaje: string;
  obligatoria: boolean;
};

export type EvaluacionEditor = {
  id?: string;
  tipo: TipoEval;
  titulo: string;
  instrucciones: string;
  lectura: string;
  tiempoLimiteMinutos: string;
  diasParaEntregar: string;
  permiteAdjuntos: boolean;
  criteriosCalificacion: string;
  activa: boolean;
  preguntas: PreguntaEditor[];
};

const TIPOS_PREGUNTA = Object.entries(TIPO_PREGUNTA).filter(([t]) => t !== "archivo");
const conOpciones = (t: string) => t === "opcion_unica" || t === "opcion_multiple";
let contador = 0;
const nuevaClave = () => `n${Date.now()}${contador++}`;

export const preguntaVacia = (): PreguntaEditor => ({
  clave: nuevaClave(),
  texto: "",
  tipo: "opcion_unica",
  opcionesTexto: "",
  respuestaEsperada: "",
  puntaje: "1",
  obligatoria: true,
});

/** Convierte el estado del editor al formato que espera el servicio. */
function serializar(e: EvaluacionEditor) {
  return {
    tipo: e.tipo,
    titulo: e.titulo,
    instrucciones: e.instrucciones || undefined,
    lectura: e.lectura || undefined,
    tiempoLimiteMinutos: e.tiempoLimiteMinutos || undefined,
    diasParaEntregar: e.diasParaEntregar || undefined,
    permiteAdjuntos: e.permiteAdjuntos,
    criteriosCalificacion: e.criteriosCalificacion || undefined,
    activa: e.activa,
    preguntas: e.preguntas.map((p) => {
      const lineas = p.opcionesTexto.split("\n").map((l) => l.trim()).filter(Boolean);
      const usados = new Set<string>();
      const opciones = lineas.map((l) => {
        const etiqueta = l.replace(/^\*\s*/, "");
        // Las opciones existentes conservan su valor (las respuestas guardadas lo usan).
        let valor = p.valoresOriginales?.[etiqueta] ?? slugOpcion(etiqueta);
        for (let n = 2; usados.has(valor); n++) valor = `${slugOpcion(etiqueta)}_${n}`;
        usados.add(valor);
        return { valor, etiqueta, correcta: l.startsWith("*") };
      });
      const correctas = opciones.filter((o) => o.correcta).map((o) => o.valor);
      return {
        id: p.id,
        texto: p.texto,
        tipo: p.tipo,
        opciones: conOpciones(p.tipo) ? opciones.map(({ valor, etiqueta }) => ({ valor, etiqueta })) : undefined,
        respuestaCorrecta:
          p.tipo === "si_no"
            ? p.respuestaEsperada === "si" || p.respuestaEsperada === "no" ? p.respuestaEsperada : undefined
            : conOpciones(p.tipo) && correctas.length
              ? p.tipo === "opcion_multiple" ? correctas : correctas[0]
              : undefined,
        respuestaEsperada: !conOpciones(p.tipo) && p.tipo !== "si_no" ? p.respuestaEsperada || undefined : undefined,
        puntaje: p.puntaje || "1",
        obligatoria: p.obligatoria,
      };
    }),
  };
}

function Campo({ label, ayuda, children, className = "" }: { label: string; ayuda?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium text-zinc-700">{label}</span>
      {children}
      {ayuda && <span className="mt-1 block text-xs text-zinc-400">{ayuda}</span>}
    </label>
  );
}

export function EditorEvaluacion({ plazaId, inicial }: { plazaId: string; inicial: EvaluacionEditor }) {
  const [ev, setEv] = useState<EvaluacionEditor>(inicial);
  const [estado, accion, pendiente] = useActionState(guardarEvaluacionAccion, undefined);
  const cambiar = <K extends keyof EvaluacionEditor>(k: K, v: EvaluacionEditor[K]) => setEv((e) => ({ ...e, [k]: v }));
  const cambiarPregunta = (i: number, cambios: Partial<PreguntaEditor>) =>
    setEv((e) => ({ ...e, preguntas: e.preguntas.map((p, n) => (n === i ? { ...p, ...cambios } : p)) }));
  const mover = (i: number, d: -1 | 1) =>
    setEv((e) => {
      const lista = [...e.preguntas];
      const j = i + d;
      if (j < 0 || j >= lista.length) return e;
      [lista[i], lista[j]] = [lista[j], lista[i]];
      return { ...e, preguntas: lista };
    });

  const puntajeTotal = ev.preguntas.reduce((t, p) => t + (Number(p.puntaje) || 0), 0);

  return (
    <form action={accion} className="space-y-6">
      <input type="hidden" name="plazaId" value={plazaId} />
      {ev.id && <input type="hidden" name="evaluacionId" value={ev.id} />}
      <input type="hidden" name="datos" value={JSON.stringify(serializar(ev))} />

      <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {(Object.keys(TIPO_EVALUACION) as TipoEval[]).map((t) => (
            <button
              key={t} type="button" onClick={() => cambiar("tipo", t)}
              className={`rounded-lg p-3 text-left ring-1 ring-inset transition-colors ${ev.tipo === t ? "bg-indigo-50 ring-indigo-400" : "ring-zinc-200 hover:bg-zinc-50"}`}
            >
              <p className="text-sm font-medium">{TIPO_EVALUACION[t].label}</p>
              <p className="mt-0.5 text-xs text-zinc-500">{TIPO_EVALUACION[t].descripcion}</p>
            </button>
          ))}
        </div>
        <Campo label="Título">
          <input required minLength={3} maxLength={200} value={ev.titulo} onChange={(e) => cambiar("titulo", e.target.value)} className={claseInput} />
        </Campo>
        <Campo label="Instrucciones" ayuda="Lo que verá el candidato antes de empezar.">
          <textarea rows={4} value={ev.instrucciones} onChange={(e) => cambiar("instrucciones", e.target.value)} className={claseInput} />
        </Campo>
        {ev.tipo === "quiz_lectura" && (
          <Campo label="Lectura" ayuda="Texto que el candidato debe leer antes de responder.">
            <textarea rows={10} required value={ev.lectura} onChange={(e) => cambiar("lectura", e.target.value)} className={claseInput} />
          </Campo>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo label="Tiempo límite (min)" ayuda="Vacío = sin cronómetro.">
            <input type="number" min={1} max={600} value={ev.tiempoLimiteMinutos} onChange={(e) => cambiar("tiempoLimiteMinutos", e.target.value)} className={claseInput} />
          </Campo>
          <Campo label="Días para entregar" ayuda="Desde que se envía. Vacío = sin fecha límite.">
            <input type="number" min={1} max={60} value={ev.diasParaEntregar} onChange={(e) => cambiar("diasParaEntregar", e.target.value)} className={claseInput} />
          </Campo>
          <div className="space-y-2 pt-6">
            <label className="flex items-center gap-2 text-sm text-zinc-700">
              <input type="checkbox" checked={ev.permiteAdjuntos} onChange={(e) => cambiar("permiteAdjuntos", e.target.checked)} className="h-4 w-4 accent-indigo-600" />
              El candidato adjunta archivos
            </label>
            <label className="flex items-center gap-2 text-sm text-zinc-700">
              <input type="checkbox" checked={ev.activa} onChange={(e) => cambiar("activa", e.target.checked)} className="h-4 w-4 accent-indigo-600" />
              Activa
            </label>
          </div>
        </div>
        <Campo label="Criterios de calificación (solo RRHH)" ayuda="No los ve el candidato. La IA y RRHH los usan para calificar.">
          <textarea rows={3} value={ev.criteriosCalificacion} onChange={(e) => cambiar("criteriosCalificacion", e.target.value)} className={claseInput} />
        </Campo>
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-sm font-semibold">Preguntas</h2>
            <p className="text-xs text-zinc-500">
              En las de opción, marca las correctas con <code className="rounded bg-zinc-100 px-1">*</code> al inicio de la línea para calificarlas automáticamente.
              Puntaje total: {puntajeTotal}
            </p>
          </div>
        </div>

        {ev.preguntas.map((p, i) => (
          <div key={p.clave} className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-400">#{i + 1}</span>
              <select value={p.tipo} onChange={(e) => cambiarPregunta(i, { tipo: e.target.value })} className={`${claseInput} max-w-48 py-1.5`}>
                {TIPOS_PREGUNTA.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <label className="flex items-center gap-1.5 text-xs text-zinc-600">
                Puntos
                <input type="number" min={0} max={1000} step="0.5" value={p.puntaje} onChange={(e) => cambiarPregunta(i, { puntaje: e.target.value })} className={`${claseInput} w-20 py-1.5`} />
              </label>
              <label className="flex items-center gap-1.5 text-xs text-zinc-600">
                <input type="checkbox" checked={p.obligatoria} onChange={(e) => cambiarPregunta(i, { obligatoria: e.target.checked })} className="h-3.5 w-3.5 accent-indigo-600" />
                Obligatoria
              </label>
              <div className="ml-auto flex gap-1">
                <button type="button" onClick={() => mover(i, -1)} aria-label="Subir" className="rounded px-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700">↑</button>
                <button type="button" onClick={() => mover(i, 1)} aria-label="Bajar" className="rounded px-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700">↓</button>
                <button
                  type="button" onClick={() => setEv((e) => ({ ...e, preguntas: e.preguntas.filter((_, n) => n !== i) }))}
                  className="rounded px-2 text-xs text-rose-600 hover:bg-rose-50"
                >
                  Quitar
                </button>
              </div>
            </div>
            <textarea rows={2} required placeholder="Texto de la pregunta" value={p.texto} onChange={(e) => cambiarPregunta(i, { texto: e.target.value })} className={claseInput} />
            {conOpciones(p.tipo) ? (
              <textarea
                rows={4} required placeholder={"Opción A\n* Opción correcta\nOpción C"}
                value={p.opcionesTexto} onChange={(e) => cambiarPregunta(i, { opcionesTexto: e.target.value })}
                className={`${claseInput} font-mono text-xs`}
              />
            ) : p.tipo === "si_no" ? (
              <label className="flex items-center gap-2 text-xs text-zinc-600">
                Respuesta correcta
                <select value={p.respuestaEsperada} onChange={(e) => cambiarPregunta(i, { respuestaEsperada: e.target.value })} className={`${claseInput} max-w-40 py-1.5`}>
                  <option value="">Sin calificar</option>
                  <option value="si">Sí</option>
                  <option value="no">No</option>
                </select>
              </label>
            ) : (
              <textarea
                rows={2} placeholder="Respuesta esperada (solo RRHH, opcional): ayuda a calificar respuestas abiertas"
                value={p.respuestaEsperada} onChange={(e) => cambiarPregunta(i, { respuestaEsperada: e.target.value })}
                className={`${claseInput} bg-amber-50/40`}
              />
            )}
          </div>
        ))}

        <button
          type="button" onClick={() => setEv((e) => ({ ...e, preguntas: [...e.preguntas, preguntaVacia()] }))}
          className="w-full rounded-xl border border-dashed border-zinc-300 py-3 text-sm font-medium text-zinc-600 hover:border-indigo-300 hover:text-indigo-700"
        >
          + Agregar pregunta
        </button>
      </section>

      {estado?.error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{estado.error}</p>}
      <div className="flex items-center gap-3 border-t border-zinc-100 pt-4">
        <button disabled={pendiente} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          {pendiente ? "Guardando…" : "Guardar evaluación"}
        </button>
        <Link href={`/plazas/${plazaId}/configuracion`} className="text-sm text-zinc-500 hover:text-zinc-900">Cancelar</Link>
      </div>
    </form>
  );
}
