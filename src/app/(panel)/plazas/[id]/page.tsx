import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { appUrl } from "@/lib/auth/enlace-candidato";
import { duplicarPlazaAccion } from "@/app/actions/plazas";
import { BotonEnviar, FormAccion } from "@/components/form-accion";
import { AccionesPlaza } from "@/components/plazas/acciones-plaza";
import { Cargando, EstadoBadge, EtapaPostulacionBadge } from "@/components/plazas/badges";
import { NotaInternaForm } from "@/components/plazas/nota-interna-form";
import { Card } from "@/components/ui";
import { getActor } from "@/lib/auth/dal";
import { ESTADO_PLAZA, MODALIDAD, claseEtiqueta, formatoFecha, formatoSalario } from "@/lib/etiquetas";
import * as P from "@/lib/servicios/plazas";

export default function PlazaPage({ params }: PageProps<"/plazas/[id]">) {
  return (
    <>
      <Link href="/plazas" className="text-xs text-zinc-500 hover:text-zinc-900">← Plazas</Link>
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Detalle params={params} />
      </Suspense>
    </>
  );
}

async function cargar(actor: P.Actor, id: string) {
  if (!P.esUuid(id)) notFound();
  try {
    return await Promise.all([P.obtenerPlaza(actor, id), P.listarCandidatosDePlaza(actor, id)]);
  } catch (e) {
    if (e instanceof P.ErrorDominio && e.codigo === "no_encontrado") notFound();
    throw e;
  }
}

function Lista({ titulo, items }: { titulo: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{titulo}</h3>
      <ul className="mt-2 space-y-1.5 text-sm text-zinc-700">
        {items.map((i, n) => (
          <li key={n} className="flex gap-2"><span className="text-indigo-500">•</span>{i}</li>
        ))}
      </ul>
    </div>
  );
}

async function Detalle({ params }: Pick<PageProps<"/plazas/[id]">, "params">) {
  const { id } = await params;
  const { usuario, actor } = await getActor();
  const [plaza, candidatos] = await cargar(actor, id);
  const esAdmin = usuario.rol === "admin";
  const acciones = P.accionesDisponibles(actor, plaza);
  const editable = P.puedeEditar(actor, plaza);
  const ultimaRevision = plaza.motivoRevision && ["en_revision", "rechazada"].includes(plaza.estado);

  return (
    <>
      <div className="mb-6 mt-2 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{plaza.titulo}</h1>
            <EstadoBadge estado={plaza.estado} />
            {plaza.etiquetas.map((e) => (
              <span key={e} className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${claseEtiqueta(e)}`}>{e}</span>
            ))}
          </div>
          <p className="mt-1 text-sm text-zinc-500">
            {plaza.codigo} · {formatoSalario(plaza.salarioMin, plaza.salarioMax, plaza.moneda)}
            {plaza.vacantes > 1 && ` · ${plaza.vacantes} vacantes`}
            {plaza.modalidad && ` · ${MODALIDAD[plaza.modalidad]}`}
            {plaza.ubicacion && ` · ${plaza.ubicacion}`}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-start gap-2 sm:justify-end">
          {editable && (
            <Link href={`/plazas/${plaza.id}/editar`} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50">
              Editar
            </Link>
          )}
          {P.puedeDuplicar(actor, plaza) && (
            <FormAccion accion={duplicarPlazaAccion} className="flex flex-col items-end gap-1">
              <input type="hidden" name="plazaId" value={plaza.id} />
              <BotonEnviar
                pendiente="Duplicando…"
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
              >
                <span title="Crea una plaza nueva con estos datos, preguntas y evaluaciones (sin candidatos)">Duplicar</span>
              </BotonEnviar>
            </FormAccion>
          )}
        </div>
      </div>

      {ultimaRevision && (
        <div className={`mb-6 rounded-xl p-4 text-sm ${plaza.estado === "rechazada" ? "bg-rose-50 text-rose-800" : "bg-orange-50 text-orange-800"}`}>
          <p className="font-medium">{plaza.estado === "rechazada" ? "RRHH rechazó la solicitud" : "RRHH pidió ajustes"}</p>
          <p className="mt-1">{plaza.motivoRevision}</p>
        </div>
      )}

      {plaza.mensajeCierre && (plaza.estado === "cubierta" || plaza.estado === "cancelada") && (
        <div className="mb-6 rounded-xl bg-zinc-100 p-4 text-sm text-zinc-700">
          <p className="font-medium">Mensaje para los postulantes</p>
          <p className="mt-1 whitespace-pre-line">{plaza.mensajeCierre}</p>
          <p className="mt-1 text-xs text-zinc-500">Se muestra en la página pública de la plaza y en el portal de cada candidato en proceso.</p>
        </div>
      )}

      {(acciones.length > 0 || esAdmin) && (
        <Card className="mb-6 p-4">
          <h2 className="mb-3 text-sm font-semibold">Acciones</h2>
          <AccionesPlaza
            plazaId={plaza.id} estadoActual={plaza.estado} acciones={acciones} puedeEliminar={esAdmin}
            postulantesEnProceso={candidatos.filter((c) => !["contratado", "descartado", "retirado"].includes(c.etapa)).length}
          />
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {(plaza.descripcion || plaza.justificacion || plaza.responsabilidades.length + plaza.requisitos.length + plaza.beneficios.length > 0) && (
          <Card className="space-y-5 p-5">
            {plaza.descripcion && <p className="whitespace-pre-line text-sm text-zinc-700">{plaza.descripcion}</p>}
            <Lista titulo="Responsabilidades" items={plaza.responsabilidades} />
            <Lista titulo="Requisitos" items={plaza.requisitos} />
            <Lista titulo="Beneficios" items={plaza.beneficios} />
            {plaza.justificacion && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Justificación</h3>
                <p className="mt-2 text-sm text-zinc-700">{plaza.justificacion}</p>
              </div>
            )}
          </Card>
          )}

          <Card>
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3">
              <h2 className="text-sm font-semibold">Candidatos</h2>
              <span className="text-xs text-zinc-500">{candidatos.length}</span>
            </div>
            {candidatos.length === 0 ? (
              <p className="px-5 py-6 text-sm text-zinc-500">Aún no hay postulaciones.</p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {candidatos.map((c) => (
                  <li key={c.postulacionId} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link href={`/postulaciones/${c.postulacionId}`} className="text-sm font-medium hover:text-indigo-700">{c.nombre}</Link>
                      <p className="truncate text-xs text-zinc-500">{c.email}{c.telefono && ` · ${c.telefono}`}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      {"puntajeIa" in c && typeof c.puntajeIa === "number" ? (
                        <span className="text-xs tabular-nums text-zinc-500">IA {c.puntajeIa}/100</span>
                      ) : null}
                      <EtapaPostulacionBadge etapa={c.etapa} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-4 text-sm font-semibold">Seguimiento</h2>
            <ol className="space-y-4">
              {plaza.historial.map((h, n) => (
                <li key={n} className="relative border-l-2 border-zinc-100 pl-4">
                  <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-indigo-500" />
                  <p className="text-sm font-medium">{ESTADO_PLAZA[h.estadoNuevo].label}</p>
                  <p className="text-xs text-zinc-500">
                    {formatoFecha(h.creadoEn)}{h.usuario && ` · ${h.usuario}`}{h.canal === "claude_mcp" && " · vía Claude"}
                  </p>
                  {h.comentario && <p className="mt-1 text-sm text-zinc-600">{h.comentario}</p>}
                </li>
              ))}
            </ol>
          </Card>

          {(esAdmin || plaza.solicitanteId === usuario.id) && (
            <Card className="space-y-3 p-5">
              <h2 className="text-sm font-semibold">Postulación</h2>
              <p className="text-xs text-zinc-500">Preguntas extra del formulario y evaluaciones (quiz, lectura, prueba técnica).</p>
              <Link href={`/plazas/${plaza.id}/configuracion`} className="inline-block rounded-lg px-3 py-1.5 text-sm font-medium text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50">
                Formulario y evaluaciones
              </Link>
              {plaza.estado === "publicada" && (
                <div>
                  <p className="text-xs text-zinc-500">Enlace público para compartir:</p>
                  <a href={`/empleos/${plaza.codigo}`} target="_blank" className="break-all font-mono text-xs text-indigo-600 hover:underline">
                    {`${appUrl()}/empleos/${plaza.codigo}`}
                  </a>
                </div>
              )}
            </Card>
          )}

          {esAdmin && (
            <Card className="p-5">
              <h2 className="text-sm font-semibold">Notas internas</h2>
              <p className="mb-3 text-xs text-zinc-500">Solo RRHH. La IA las usa como criterios al evaluar candidatos.</p>
              {plaza.notasInternas && plaza.notasInternas.length > 0 && (
                <ul className="mb-4 space-y-2">
                  {plaza.notasInternas.map((n) => (
                    <li key={n.id} className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      {n.contenido}
                      <span className="mt-1 block text-[11px] text-amber-700/70">{formatoFecha(n.creadoEn)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <NotaInternaForm plazaId={plaza.id} />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
