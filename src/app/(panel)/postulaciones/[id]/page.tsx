import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  asignarEvaluacionAccion,
  calificarAccion,
  cambiarEtapaAccion,
  notaCandidatoAccion,
  reenviarEnlaceAccion,
  reprogramarAccion,
  responderConsultaAccion,
} from "@/app/actions/postulaciones";
import { claseInput } from "@/components/formularios/campo-pregunta";
import { BotonEnviar, FormAccion } from "@/components/form-accion";
import { Cargando, EtapaPostulacionBadge } from "@/components/plazas/badges";
import { Card, Pill, Puntaje } from "@/components/ui";
import { getActor } from "@/lib/auth/dal";
import {
  ESTADO_ASIGNACION,
  ESTADO_CORREO,
  ETAPA_POSTULACION,
  TIPO_CORREO,
  TIPO_EVALUACION,
  formatearValor,
  formatoFecha,
} from "@/lib/etiquetas";
import { ErrorDominio, esUuid } from "@/lib/servicios/plazas";
import { obtenerPostulacion } from "@/lib/servicios/postulaciones";

type Props = PageProps<"/postulaciones/[id]">;

export default function PostulacionPage({ params }: Props) {
  return (
    <Suspense fallback={<Cargando alto="h-96" />}>
      <Detalle params={params} />
    </Suspense>
  );
}

const RECOMENDACION = {
  avanzar: { label: "Avanzar", clase: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  revisar: { label: "Revisar", clase: "bg-amber-50 text-amber-700 ring-amber-200" },
  descartar: { label: "Descartar", clase: "bg-rose-50 text-rose-700 ring-rose-200" },
} as const;

function minutos(desde: Date | null, hasta: Date | null) {
  if (!desde || !hasta) return null;
  return Math.max(1, Math.round((hasta.getTime() - desde.getTime()) / 60000));
}

async function Detalle({ params }: Pick<Props, "params">) {
  const { id } = await params;
  if (!esUuid(id)) notFound();
  const { usuario, actor } = await getActor();
  let p;
  try {
    p = await obtenerPostulacion(actor, id);
  } catch (e) {
    if (e instanceof ErrorDominio) notFound();
    throw e;
  }
  const esAdmin = usuario.rol === "admin";
  const abiertas = p.consultas.filter((c) => c.estado === "abierta").length;

  return (
    <>
      <Link href={esAdmin ? "/postulaciones" : `/plazas/${p.plaza.id}`} className="text-xs text-zinc-500 hover:text-zinc-900">
        ← {esAdmin ? "Candidatos" : p.plaza.titulo}
      </Link>
      <div className="mb-6 mt-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{p.candidato.nombre}</h1>
            <EtapaPostulacionBadge etapa={p.etapa} />
          </div>
          <p className="mt-1 text-sm text-zinc-500">
            {p.candidato.email}
            {p.candidato.telefono && ` · ${p.candidato.telefono}`}
          </p>
          <p className="mt-0.5 text-xs text-zinc-400">
            <Link href={`/plazas/${p.plaza.id}`} className="hover:text-zinc-700">{p.plaza.codigo} · {p.plaza.titulo}</Link>
            {" · "}aplicó {formatoFecha(p.aplicoEn)}{p.fuente && ` · vía ${p.fuente}`}
          </p>
        </div>
        {p.cvArchivoId && (
          <a href={`/api/archivos/${p.cvArchivoId}`} className="shrink-0 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50">
            Descargar CV
          </a>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="p-5">
            <h2 className="mb-4 text-sm font-semibold">Respuestas del formulario</h2>
            <dl className="space-y-3">
              {p.respuestas.map((r, i) => (
                <div key={i} className="grid gap-1 sm:grid-cols-5">
                  <dt className="text-sm text-zinc-500 sm:col-span-2">{r.pregunta}</dt>
                  <dd className="text-sm text-zinc-900 sm:col-span-3">
                    {r.archivoId ? (
                      <a href={`/api/archivos/${r.archivoId}`} className="text-indigo-600 hover:underline">{formatearValor(r.valor)}</a>
                    ) : (
                      <span className="whitespace-pre-line">{formatearValor(r.valor, r.opciones, r.tipo)}</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card>
            <h2 className="border-b border-zinc-100 px-5 py-3 text-sm font-semibold">Evaluaciones</h2>
            {p.evaluaciones.length === 0 && <p className="px-5 py-4 text-sm text-zinc-500">No se le ha enviado ninguna evaluación.</p>}
            <ul className="divide-y divide-zinc-100">
              {p.evaluaciones.map((e) => {
                const usados = minutos(e.iniciadaEn, e.entregadaEn);
                return (
                  <li key={e.asignacionId} className="space-y-3 px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">{e.titulo}</p>
                        <p className="text-xs text-zinc-500">
                          {TIPO_EVALUACION[e.tipo].label}
                          {e.enviadaEn && ` · enviada ${formatoFecha(e.enviadaEn)}`}
                          {e.fechaLimite && ` · vence ${formatoFecha(e.fechaLimite)}`}
                          {e.entregadaEn && ` · entregada ${formatoFecha(e.entregadaEn)}`}
                          {usados && e.tiempoLimiteMinutos && ` · usó ${usados} de ${e.tiempoLimiteMinutos} min`}
                          {e.tiempoPropio && ` · ${e.tiempoPropio} min solo para este candidato`}
                        </p>
                        {e.reabiertaEn && (
                          <p className="text-xs text-amber-700">
                            Reabierta {e.vecesReabierta > 1 ? `${e.vecesReabierta} veces, la última ` : ""}el {formatoFecha(e.reabiertaEn)}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {e.detalle?.puntajeMaximo && Number(e.detalle.puntajeMaximo) > 0 && (
                          <span className="text-sm font-semibold tabular-nums">
                            {Number(e.detalle.puntajeObtenido ?? 0)} / {Number(e.detalle.puntajeMaximo)}
                          </span>
                        )}
                        <Pill clase={ESTADO_ASIGNACION[e.estado].clase}>{ESTADO_ASIGNACION[e.estado].label}</Pill>
                      </div>
                    </div>

                    {e.detalle && (e.estado === "entregada" || e.estado === "calificada") && (
                      <details className="rounded-lg bg-zinc-50 p-3">
                        <summary className="cursor-pointer text-sm font-medium text-zinc-700">Ver respuestas</summary>
                        <ol className="mt-3 space-y-3">
                          {e.detalle.respuestas.map((r, i) => (
                            <li key={i} className="text-sm">
                              <p className="text-zinc-500">{i + 1}. {r.pregunta}</p>
                              <p className="mt-0.5 flex items-start gap-2 whitespace-pre-line text-zinc-900">
                                {r.esCorrecta === true && <span className="text-emerald-600">✓</span>}
                                {r.esCorrecta === false && <span className="text-rose-600">✗</span>}
                                {formatearValor(r.valor, r.opciones)}
                              </p>
                              {r.esCorrecta === false && r.respuestaCorrecta && (
                                <p className="text-xs text-emerald-700">Correcta: {formatearValor(r.respuestaCorrecta, r.opciones)}</p>
                              )}
                              {r.respuestaEsperada && <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">Esperada: {r.respuestaEsperada}</p>}
                            </li>
                          ))}
                        </ol>
                        {e.detalle.archivos.length > 0 && (
                          <p className="mt-3 text-sm">
                            Archivos:{" "}
                            {e.detalle.archivos.map((f, i) => (
                              <span key={f.id}>{i > 0 && ", "}<a href={`/api/archivos/${f.id}`} className="text-indigo-600 hover:underline">{f.nombre}</a></span>
                            ))}
                          </p>
                        )}
                        {e.detalle.comentarioCandidato && <p className="mt-2 text-sm text-zinc-600">Comentario: {e.detalle.comentarioCandidato}</p>}
                        {e.detalle.criteriosCalificacion && (
                          <p className="mt-2 rounded bg-zinc-100 px-2 py-1 text-xs text-zinc-600">Criterios: {e.detalle.criteriosCalificacion}</p>
                        )}
                        <FormAccion accion={calificarAccion} className="mt-3 flex flex-wrap items-center gap-2" exito="Calificación guardada">
                          <input type="hidden" name="asignacionId" value={e.asignacionId} />
                          <label className="text-xs text-zinc-600">Puntaje final</label>
                          <input
                            name="puntaje" type="number" min={0} step="0.5" required
                            max={e.detalle.puntajeMaximo && Number(e.detalle.puntajeMaximo) > 0 ? Number(e.detalle.puntajeMaximo) : undefined}
                            defaultValue={e.detalle.puntajeObtenido ? Number(e.detalle.puntajeObtenido) : ""}
                            className={`${claseInput} w-24 py-1.5`}
                          />
                          <BotonEnviar className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60">Calificar</BotonEnviar>
                        </FormAccion>
                      </details>
                    )}

                    {esAdmin && !["descartado", "retirado", "contratado"].includes(p.etapa) && (
                      <details className="rounded-lg border border-zinc-100 px-3 py-2">
                        <summary className="cursor-pointer text-sm text-zinc-600">
                          {["entregada", "calificada", "vencida"].includes(e.estado) ? "Reabrir para el candidato" : "Ajustar plazo y tiempo"}
                        </summary>
                        <FormAccion accion={reprogramarAccion} className="mt-3 space-y-3" exito="Listo">
                          <input type="hidden" name="asignacionId" value={e.asignacionId} />
                          {["entregada", "calificada", "vencida"].includes(e.estado) && (
                            <p className="text-xs text-amber-700">
                              El candidato podrá corregir y volver a enviar (sus respuestas actuales quedan precargadas). El cronómetro empieza de nuevo y la calificación se borra.
                            </p>
                          )}
                          <div className="flex flex-wrap gap-3">
                            <label className="text-xs text-zinc-600">
                              Días para entregar (desde hoy)
                              <input name="dias" type="number" min={1} max={60} defaultValue={e.diasEvaluacion ?? ""} placeholder="Sin límite" className={`${claseInput} mt-1 w-36 py-1.5`} />
                            </label>
                            <label className="text-xs text-zinc-600">
                              Minutos al iniciar
                              <input name="minutos" type="number" min={1} max={600} defaultValue={e.tiempoPropio ?? ""} placeholder={e.tiempoEvaluacion ? `${e.tiempoEvaluacion} (de la evaluación)` : "Sin cronómetro"} className={`${claseInput} mt-1 w-44 py-1.5`} />
                            </label>
                          </div>
                          <p className="text-[11px] text-zinc-400">Minutos vacío = usar los de la evaluación. Días vacío = sin fecha límite.</p>
                          <label className="flex items-center gap-2 text-sm text-zinc-700">
                            <input type="checkbox" name="notificar" defaultChecked className="h-4 w-4 accent-indigo-600" />
                            Avisar al candidato por correo
                          </label>
                          <BotonEnviar>{["entregada", "calificada", "vencida"].includes(e.estado) ? "Reabrir evaluación" : "Guardar plazo"}</BotonEnviar>
                        </FormAccion>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
            {esAdmin && p.evaluacionesDisponibles && p.evaluacionesDisponibles.length > 0 && !["descartado", "retirado", "contratado"].includes(p.etapa) && (
              <FormAccion accion={asignarEvaluacionAccion} className="flex flex-wrap items-center gap-2 border-t border-zinc-100 px-5 py-3" exito="Evaluación enviada al candidato">
                <input type="hidden" name="postulacionId" value={p.id} />
                <select name="evaluacionId" required className={`${claseInput} max-w-sm py-1.5`}>
                  {p.evaluacionesDisponibles.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.titulo} ({TIPO_EVALUACION[e.tipo].label}{e.diasParaEntregar ? `, ${e.diasParaEntregar} días` : ""})
                    </option>
                  ))}
                </select>
                <BotonEnviar pendiente="Enviando…">Enviar evaluación</BotonEnviar>
              </FormAccion>
            )}
            {esAdmin && p.evaluacionesDisponibles?.length === 0 && p.evaluaciones.length === 0 && (
              <p className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">
                Configura evaluaciones en <Link href={`/plazas/${p.plaza.id}/configuracion`} className="text-indigo-600 hover:underline">Formulario y evaluaciones</Link>.
              </p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 text-sm font-semibold">Dudas del candidato {abiertas > 0 && <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-xs text-amber-800">{abiertas} sin responder</span>}</h2>
            {p.consultas.length === 0 ? (
              <p className="text-sm text-zinc-500">Sin consultas.</p>
            ) : (
              <ul className="space-y-3">
                {p.consultas.map((c) => (
                  <li key={c.id} className="rounded-lg border border-zinc-100 p-3 text-sm">
                    <p>{c.pregunta}</p>
                    <p className="text-[11px] text-zinc-400">{formatoFecha(c.creadoEn)}</p>
                    {c.respuesta ? (
                      <p className="mt-2 whitespace-pre-line rounded-md bg-indigo-50 px-3 py-2 text-indigo-900">{c.respuesta}</p>
                    ) : esAdmin ? (
                      <FormAccion accion={responderConsultaAccion} className="mt-2 space-y-2">
                        <input type="hidden" name="consultaId" value={c.id} />
                        <textarea name="respuesta" rows={2} required className={claseInput} placeholder="Respuesta (se envía por correo al candidato)" />
                        <BotonEnviar pendiente="Enviando…">Responder</BotonEnviar>
                      </FormAccion>
                    ) : (
                      <p className="mt-1 text-xs text-amber-700">Pendiente de respuesta de RRHH</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {esAdmin && (
            <Card className="p-5">
              <h2 className="mb-3 text-sm font-semibold">Etapa del candidato</h2>
              <FormAccion accion={cambiarEtapaAccion} className="space-y-3" exito="Etapa actualizada">
                <input type="hidden" name="postulacionId" value={p.id} />
                <select name="etapa" defaultValue={p.etapa} className={claseInput}>
                  {Object.entries(ETAPA_POSTULACION).map(([v, i]) => <option key={v} value={v}>{i.label}</option>)}
                </select>
                <label className="flex items-center gap-2 text-sm text-zinc-700">
                  <input type="checkbox" name="notificar" defaultChecked className="h-4 w-4 accent-indigo-600" />
                  Avisar al candidato por correo
                </label>
                <textarea name="mensaje" rows={2} placeholder="Mensaje personalizado (opcional)" className={claseInput} />
                <BotonEnviar>Guardar etapa</BotonEnviar>
              </FormAccion>
            </Card>
          )}

          {esAdmin && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold">Análisis de IA</h2>
              {p.ia ? (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center gap-3">
                    <Puntaje valor={p.ia.puntaje ?? 0} />
                    {p.ia.recomendacion && <Pill clase={RECOMENDACION[p.ia.recomendacion].clase}>{RECOMENDACION[p.ia.recomendacion].label}</Pill>}
                  </div>
                  <p className="whitespace-pre-line text-sm text-zinc-700">{p.ia.resumen}</p>
                  <p className="text-[11px] text-zinc-400">{formatoFecha(p.ia.analizadoEn)}</p>
                </div>
              ) : (
                <p className="mt-2 text-sm text-zinc-500">
                  Sin análisis. Pídeselo a Claude: “Analiza a {p.candidato.nombre.split(" ")[0]} para {p.plaza.codigo}”.
                </p>
              )}
            </Card>
          )}

          {esAdmin && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold">Notas internas</h2>
              <p className="mb-3 text-xs text-zinc-500">Solo RRHH. La IA las usa al evaluar a este candidato.</p>
              {p.notas && p.notas.length > 0 && (
                <ul className="mb-3 space-y-2">
                  {p.notas.map((n) => (
                    <li key={n.id} className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      {n.contenido}
                      <span className="mt-1 block text-[11px] text-amber-700/70">{formatoFecha(n.creadoEn)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <FormAccion accion={notaCandidatoAccion} className="space-y-2" limpiar>
                <input type="hidden" name="plazaId" value={p.plaza.id} />
                <input type="hidden" name="postulacionId" value={p.id} />
                <textarea name="contenido" rows={2} required className={claseInput} />
                <BotonEnviar className="rounded-lg bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60">Agregar nota</BotonEnviar>
              </FormAccion>
            </Card>
          )}

          {esAdmin && (
            <Card className="space-y-3 p-5">
              <h2 className="text-sm font-semibold">Enlace del candidato</h2>
              <p className="break-all rounded bg-zinc-50 px-2 py-1.5 font-mono text-[11px] text-zinc-600">{p.urlPortal}</p>
              <FormAccion accion={reenviarEnlaceAccion} exito="Enlace reenviado">
                <input type="hidden" name="postulacionId" value={p.id} />
                <BotonEnviar className="rounded-lg px-3 py-1.5 text-sm text-zinc-700 ring-1 ring-zinc-300 hover:bg-zinc-50 disabled:opacity-60" pendiente="Enviando…">
                  Reenviar por correo
                </BotonEnviar>
              </FormAccion>
            </Card>
          )}

          {esAdmin && p.otrasPostulaciones && p.otrasPostulaciones.length > 0 && (
            <Card className="p-5">
              <h2 className="mb-2 text-sm font-semibold">Otras postulaciones</h2>
              <ul className="space-y-1.5 text-sm">
                {p.otrasPostulaciones.map((o) => (
                  <li key={o.postulacionId} className="flex items-center justify-between gap-2">
                    <Link href={`/postulaciones/${o.postulacionId}`} className="truncate text-indigo-600 hover:underline">{o.codigo} · {o.plaza}</Link>
                    <EtapaPostulacionBadge etapa={o.etapa} />
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {esAdmin && p.correos && p.correos.length > 0 && (
            <Card className="p-5">
              <h2 className="mb-2 text-sm font-semibold">Correos enviados</h2>
              <ul className="space-y-2">
                {p.correos.map((c, i) => (
                  <li key={i} className="text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-700">{TIPO_CORREO[c.tipo]}</span>
                      <Pill clase={ESTADO_CORREO[c.estado].clase}>{ESTADO_CORREO[c.estado].label}</Pill>
                    </div>
                    <p className="text-zinc-400">{formatoFecha(c.creadoEn)}{c.error && ` · ${c.error}`}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
