import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { iniciarEvaluacionAccion } from "@/app/actions/portal";
import { CampoPregunta } from "@/components/formularios/campo-pregunta";
import { TIPO_EVALUACION, formatoFecha, formatoTamano } from "@/lib/etiquetas";
import { ErrorDominio } from "@/lib/servicios/plazas";
import { obtenerEvaluacionCandidato } from "@/lib/servicios/postulaciones";
import { FormularioEvaluacion } from "./formulario";

type Props = PageProps<"/portal/[token]/evaluacion/[asignacionId]">;

export default function EvaluacionPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl border border-zinc-200 bg-white" />}>
      <Evaluacion params={params} />
    </Suspense>
  );
}

async function Evaluacion({ params }: Pick<Props, "params">) {
  const { token, asignacionId } = await params;
  let d;
  try {
    d = await obtenerEvaluacionCandidato(token, asignacionId);
  } catch (e) {
    if (e instanceof ErrorDominio) notFound();
    throw e;
  }
  const { asignacion: a, evaluacion: e } = d;
  const abierta = a.estado === "enviada" || a.estado === "en_progreso";
  const respuestas = new Map(d.respuestas.map((r) => [r.preguntaId, r.valor]));

  return (
    <div className="space-y-6">
      <Link href={`/portal/${token}`} className="text-xs text-zinc-500 hover:text-zinc-900">← Mi postulación</Link>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">{TIPO_EVALUACION[e.tipo].label} · {d.plaza.titulo}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{e.titulo}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {e.tiempoLimiteMinutos && `Tiempo: ${e.tiempoLimiteMinutos} minutos desde que la inicies. `}
          {a.fechaLimite && abierta && `Disponible hasta el ${formatoFecha(a.fechaLimite)}.`}
        </p>
      </div>

      {e.instrucciones && (
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Instrucciones</h2>
          <p className="mt-2 whitespace-pre-line text-sm text-zinc-700">{e.instrucciones}</p>
        </section>
      )}

      {abierta && a.reabiertaEn && (
        <div className="rounded-xl bg-sky-50 p-4 text-sm text-sky-800">
          RRHH habilitó de nuevo esta evaluación. Tus respuestas anteriores están precargadas: revísalas y vuelve a enviarla.
        </div>
      )}

      {!abierta && (
        <div className={`rounded-xl p-4 text-sm ${a.estado === "vencida" ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"}`}>
          {a.estado === "vencida"
            ? "El plazo para responder esta evaluación terminó. Si necesitas más tiempo, escríbenos desde tu postulación."
            : `Recibimos tu evaluación${a.entregadaEn ? ` el ${formatoFecha(a.entregadaEn)}` : ""}. Ya no se puede modificar; si necesitas corregir algo, escríbenos desde tu postulación.`}
        </div>
      )}

      {d.requiereIniciar ? (
        <form action={iniciarEvaluacionAccion} className="rounded-xl border border-indigo-200 bg-indigo-50 p-5">
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="asignacionId" value={a.id} />
          <p className="text-sm text-indigo-900">
            Al iniciar se mostrará {e.tipo === "quiz_lectura" ? "la lectura y " : ""}las preguntas, y empezará a correr el tiempo de {e.tiempoLimiteMinutos} minutos.
            Cuando termine el tiempo tus respuestas se enviarán automáticamente.
          </p>
          <button className="mt-4 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700">Iniciar evaluación</button>
        </form>
      ) : (
        <>
          {e.lectura && (
            <section className="rounded-xl border border-zinc-200 bg-white p-6">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Lectura</h2>
              <div className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-zinc-800">{e.lectura}</div>
            </section>
          )}

          {d.archivos.length > 0 && (
            <section className="rounded-xl border border-zinc-200 bg-white p-5">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Archivos de la evaluación</h2>
              <ul className="mt-2 space-y-1.5 text-sm">
                {d.archivos.map((f) => (
                  <li key={f.id}>
                    <a href={`/api/portal/${token}/archivos/${f.id}`} className="text-indigo-600 hover:underline">{f.nombre}</a>
                    <span className="ml-2 text-xs text-zinc-400">{formatoTamano(f.tamano)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {abierta ? (
            <FormularioEvaluacion
              token={token}
              asignacionId={a.id}
              preguntas={d.preguntas}
              permiteAdjuntos={e.permiteAdjuntos}
              limite={a.limite?.toISOString() ?? null}
              cronometrada={Boolean(e.tiempoLimiteMinutos)}
              respuestasPrevias={Object.fromEntries(respuestas)}
              archivosPrevios={d.entregados}
            />
          ) : (
            d.preguntas.length > 0 && (
              <section className="space-y-5 rounded-xl border border-zinc-200 bg-white p-6">
                <h2 className="text-sm font-semibold">Tus respuestas</h2>
                {d.preguntas.map((p, i) => (
                  <CampoPregunta key={p.id} numero={i + 1} pregunta={p} nombre={`p:${p.id}`} valor={respuestas.get(p.id)} deshabilitado />
                ))}
                {a.comentarioCandidato && <p className="text-sm text-zinc-600"><span className="font-medium">Comentario:</span> {a.comentarioCandidato}</p>}
                {d.entregados.length > 0 && (
                  <p className="text-sm text-zinc-600"><span className="font-medium">Archivos enviados:</span> {d.entregados.map((f) => f.nombre).join(", ")}</p>
                )}
              </section>
            )
          )}
        </>
      )}
    </div>
  );
}
