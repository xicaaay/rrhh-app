import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { eliminarEvaluacionAccion, eliminarPreguntaExtraAccion, quitarArchivoAccion } from "@/app/actions/configuracion";
import { AdjuntosForm } from "@/components/configuracion/adjuntos-form";
import { PreguntaExtraForm } from "@/components/configuracion/pregunta-extra-form";
import { Cargando } from "@/components/plazas/badges";
import { Card, Pill } from "@/components/ui";
import { getActor } from "@/lib/auth/dal";
import { TIPO_EVALUACION, TIPO_PREGUNTA, formatoTamano } from "@/lib/etiquetas";
import { obtenerConfiguracion } from "@/lib/servicios/configuracion-plaza";
import * as P from "@/lib/servicios/plazas";

export default function ConfiguracionPage({ params }: PageProps<"/plazas/[id]/configuracion">) {
  return (
    <Suspense fallback={<Cargando alto="h-96" />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Pick<PageProps<"/plazas/[id]/configuracion">, "params">) {
  const { id } = await params;
  const { usuario, actor } = await getActor();
  if (!P.esUuid(id)) notFound();
  let plaza, config;
  try {
    // obtenerConfiguracion valida que sea RRHH o quien solicitó la plaza.
    [plaza, config] = await Promise.all([P.obtenerPlaza(actor, id), obtenerConfiguracion(actor, id)]);
  } catch (e) {
    if (e instanceof P.ErrorDominio) notFound();
    throw e;
  }
  const esAdmin = usuario.rol === "admin";
  const cerrada = ["cubierta", "cancelada", "rechazada"].includes(plaza.estado);

  return (
    <>
      <Link href={`/plazas/${id}`} className="text-xs text-zinc-500 hover:text-zinc-900">← {plaza.titulo}</Link>
      <div className="mb-6 mt-2">
        <h1 className="text-2xl font-semibold tracking-tight">Formulario y evaluaciones</h1>
        <p className="mt-1 text-sm text-zinc-500">{plaza.codigo} · Preguntas extra para postularse y evaluaciones que puedes enviar a los candidatos.</p>
      </div>
      {!esAdmin && (
        <p className="mb-6 rounded-lg bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
          Tú defines qué preguntar y qué evaluar en tu plaza. RRHH decide cuándo enviar cada evaluación a los candidatos y las califica; podrás ver las respuestas en el perfil de cada candidato.
        </p>
      )}
      {cerrada && <p className="mb-6 rounded-lg bg-zinc-100 px-4 py-3 text-sm text-zinc-600">La plaza está cerrada: la configuración es solo de lectura.</p>}

      <div className="space-y-6">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Preguntas del formulario de postulación</h2>
          <p className="mb-4 mt-1 text-xs text-zinc-500">
            Todas las plazas incluyen las{" "}
            {esAdmin ? <Link href="/preguntas-base" className="text-indigo-700 hover:underline">preguntas base</Link> : "preguntas base"}{" "}
            (DPI, vehículo, zona, CV, pretensión salarial, experiencia, disponibilidad, horario y las que agregue RRHH). Aquí agregas las específicas de esta plaza.
          </p>
          {config.preguntasExtra.length > 0 ? (
            <ul className="mb-4 divide-y divide-zinc-100 rounded-lg border border-zinc-100">
              {config.preguntasExtra.map((p) => (
                <li key={p.id} className="flex items-start gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">{p.texto}{p.obligatoria && <span className="text-rose-500"> *</span>}</p>
                    <p className="text-xs text-zinc-500">
                      {TIPO_PREGUNTA[p.tipo]}
                      {p.opciones && p.tipo !== "si_no" && ` · ${p.opciones.map((o) => o.etiqueta).join(", ")}`}
                    </p>
                  </div>
                  {!cerrada && (
                    <form action={eliminarPreguntaExtraAccion}>
                      <input type="hidden" name="preguntaId" value={p.id} />
                      <button className="text-xs text-zinc-400 hover:text-rose-700">Quitar</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-zinc-500">Sin preguntas extra.</p>
          )}
          {!cerrada && <PreguntaExtraForm plazaId={id} />}
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3">
            <div>
              <h2 className="text-sm font-semibold">Evaluaciones</h2>
              <p className="text-xs text-zinc-500">Se envían a cada candidato desde su ficha.</p>
            </div>
            {!cerrada && (
              <Link href={`/plazas/${id}/configuracion/evaluacion/nueva`} className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700">
                Nueva evaluación
              </Link>
            )}
          </div>
          {config.evaluaciones.length === 0 ? (
            <p className="px-5 py-6 text-sm text-zinc-500">Aún no hay evaluaciones.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {config.evaluaciones.map((e) => {
                const puntos = e.preguntas.reduce((t, p) => t + Number(p.puntaje), 0);
                return (
                  <li key={e.id} className={`space-y-3 px-5 py-4 ${e.activa ? "" : "opacity-60"}`}>
                    <div className="flex flex-wrap items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium">{e.titulo}</p>
                          <Pill clase="bg-zinc-100 text-zinc-600 ring-zinc-200">{TIPO_EVALUACION[e.tipo].label}</Pill>
                          {!e.activa && <Pill clase="bg-zinc-50 text-zinc-500 ring-zinc-200">Inactiva</Pill>}
                        </div>
                        <p className="mt-1 text-xs text-zinc-500">
                          {[
                            `${e.preguntas.length} pregunta${e.preguntas.length === 1 ? "" : "s"} (${puntos} pts)`,
                            e.tiempoLimiteMinutos && `${e.tiempoLimiteMinutos} min`,
                            e.diasParaEntregar && `${e.diasParaEntregar} día${e.diasParaEntregar === 1 ? "" : "s"} para entregar`,
                            e.permiteAdjuntos && "con entrega de archivos",
                            `enviada a ${e.asignaciones} candidato${e.asignaciones === 1 ? "" : "s"}`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      {!cerrada && (
                        <div className="flex items-center gap-2">
                          <Link href={`/plazas/${id}/configuracion/evaluacion/${e.id}`} className="rounded-lg px-3 py-1.5 text-sm text-zinc-700 ring-1 ring-zinc-300 hover:bg-zinc-50">Editar</Link>
                          <form action={eliminarEvaluacionAccion}>
                            <input type="hidden" name="evaluacionId" value={e.id} />
                            <button className="rounded-lg px-2 py-1.5 text-sm text-zinc-400 hover:text-rose-700" title={e.asignaciones > 0 ? "Ya se envió: se desactivará" : "Eliminar"}>
                              {e.asignaciones > 0 ? "Desactivar" : "Eliminar"}
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                    {(e.tipo === "prueba_tecnica" || e.archivos.length > 0) && (
                      <div className="rounded-lg bg-zinc-50 px-3 py-2">
                        <p className="mb-1 text-xs font-medium text-zinc-600">Archivos del enunciado</p>
                        {e.archivos.length > 0 && (
                          <ul className="mb-2 space-y-1 text-xs">
                            {e.archivos.map((a) => (
                              <li key={a.id} className="flex items-center gap-2">
                                <a href={`/api/archivos/${a.id}`} className="text-indigo-600 hover:underline">{a.nombre}</a>
                                <span className="text-zinc-400">{formatoTamano(a.tamano)}</span>
                                {!cerrada && (
                                  <form action={quitarArchivoAccion}>
                                    <input type="hidden" name="evaluacionId" value={e.id} />
                                    <input type="hidden" name="archivoId" value={a.id} />
                                    <button className="text-zinc-400 hover:text-rose-700">quitar</button>
                                  </form>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                        {!cerrada && <AdjuntosForm evaluacionId={e.id} />}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
