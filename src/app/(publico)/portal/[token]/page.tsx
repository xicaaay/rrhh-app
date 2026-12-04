import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Pill } from "@/components/ui";
import { ESTADO_ASIGNACION, MENSAJE_CIERRE, TIPO_EVALUACION, formatoFecha } from "@/lib/etiquetas";
import { ErrorDominio } from "@/lib/servicios/plazas";
import { obtenerPortal, type EtapaPostulacion } from "@/lib/servicios/postulaciones";
import { FormularioConsulta } from "./consulta";

/** Lo que ve el candidato de cada etapa (sin revelar detalles internos). */
const ETAPA_CANDIDATO: Record<EtapaPostulacion, { titulo: string; texto: string; paso: number }> = {
  aplico: { titulo: "Postulación recibida", texto: "Nuestro equipo revisará tu perfil pronto.", paso: 1 },
  en_revision: { titulo: "En revisión", texto: "Estamos revisando tu perfil.", paso: 1 },
  evaluacion_enviada: { titulo: "Evaluación pendiente", texto: "Tienes evaluaciones por responder. Revísalas abajo.", paso: 2 },
  evaluacion_completada: { titulo: "Evaluación recibida", texto: "Recibimos tus respuestas; las estamos revisando.", paso: 2 },
  entrevista: { titulo: "Entrevista", texto: "Queremos conocerte. Te contactaremos para coordinar la entrevista.", paso: 3 },
  oferta: { titulo: "Oferta", texto: "Avanzaste a la etapa de oferta. Te contactaremos con los detalles.", paso: 4 },
  contratado: { titulo: "¡Contratado/a!", texto: "Bienvenido/a al equipo.", paso: 4 },
  descartado: { titulo: "Proceso finalizado", texto: "Gracias por tu interés. En esta ocasión continuamos con otros perfiles.", paso: 0 },
  retirado: { titulo: "Postulación retirada", texto: "Tu postulación ya no está activa.", paso: 0 },
};
const PASOS = ["Postulación", "Evaluación", "Entrevista", "Resultado"];

export default function PortalPage({ params }: PageProps<"/portal/[token]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl border border-zinc-200 bg-white" />}>
      <Portal params={params} />
    </Suspense>
  );
}

async function Portal({ params }: Pick<PageProps<"/portal/[token]">, "params">) {
  const { token } = await params;
  let datos;
  try {
    datos = await obtenerPortal(token);
  } catch (e) {
    if (e instanceof ErrorDominio) notFound();
    throw e;
  }
  const { postulacion: p, asignaciones, consultas } = datos;
  const etapa = ETAPA_CANDIDATO[p.etapa];
  // Plaza cerrada y candidato sin respuesta final: se le muestra el mensaje de cierre.
  const cierre =
    (p.plazaEstado === "cubierta" || p.plazaEstado === "cancelada") && !["contratado", "descartado", "retirado"].includes(p.etapa)
      ? (p.plazaMensajeCierre ?? MENSAJE_CIERRE[p.plazaEstado])
      : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-zinc-500">Hola, {p.candidato.split(" ")[0]}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{p.plazaTitulo}</h1>
        <p className="mt-1 text-xs text-zinc-400">{p.plazaCodigo} · postulación enviada el {formatoFecha(p.aplicoEn)}</p>
      </div>

      {cierre ? (
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="text-sm font-semibold">{p.plazaEstado === "cubierta" ? "La plaza ya fue cubierta" : "La plaza se cerró"}</h2>
          <p className="mt-1 whitespace-pre-line text-sm text-zinc-600">{cierre}</p>
          <Link href="/empleos" className="mt-3 inline-block text-sm font-medium text-indigo-700 hover:underline">Ver otras plazas abiertas →</Link>
        </section>
      ) : (
      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="text-sm font-semibold">{etapa.titulo}</h2>
        <p className="mt-1 text-sm text-zinc-600">{etapa.texto}</p>
        {etapa.paso > 0 && (
          <ol className="mt-5 grid grid-cols-4 gap-2">
            {PASOS.map((nombre, i) => (
              <li key={nombre}>
                <div className={`h-1.5 rounded-full ${i < etapa.paso ? "bg-indigo-600" : "bg-zinc-200"}`} />
                <p className={`mt-1.5 text-[11px] ${i < etapa.paso ? "font-medium text-indigo-700" : "text-zinc-400"}`}>{nombre}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
      )}

      <section className="rounded-xl border border-zinc-200 bg-white">
        <h2 className="border-b border-zinc-100 px-5 py-3 text-sm font-semibold">Evaluaciones</h2>
        {asignaciones.length === 0 ? (
          <p className="px-5 py-6 text-sm text-zinc-500">Por ahora no tienes evaluaciones asignadas. Te avisaremos por correo si te enviamos alguna.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {asignaciones.map((a) => {
              const abierta = a.estado === "enviada" || a.estado === "en_progreso";
              const e = ESTADO_ASIGNACION[a.estado];
              return (
                <li key={a.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium">{a.titulo}</p>
                    <p className="text-xs text-zinc-500">
                      {TIPO_EVALUACION[a.tipo].label}
                      {a.tiempoLimiteMinutos && ` · ${a.tiempoLimiteMinutos} min al iniciar`}
                      {a.fechaLimite && abierta && ` · vence ${formatoFecha(a.fechaLimite)}`}
                      {a.entregadaEn && ` · entregada ${formatoFecha(a.entregadaEn)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Pill clase={e.clase}>{a.estado === "calificada" ? "Entregada" : e.label}</Pill>
                    <Link
                      href={`/portal/${token}/evaluacion/${a.id}`}
                      className={abierta ? "rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700" : "text-sm text-zinc-500 hover:text-zinc-900"}
                    >
                      {abierta ? (a.estado === "en_progreso" ? "Continuar" : "Responder") : "Ver"}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-5">
        <h2 className="text-sm font-semibold">¿Tienes dudas?</h2>
        <p className="mb-4 mt-1 text-sm text-zinc-500">Escríbenos y te responderemos aquí y por correo.</p>
        {consultas.length > 0 && (
          <ul className="mb-5 space-y-3">
            {consultas.map((c) => (
              <li key={c.id} className="rounded-lg border border-zinc-100 p-3 text-sm">
                <p className="text-zinc-800">{c.pregunta}</p>
                <p className="mt-0.5 text-[11px] text-zinc-400">{formatoFecha(c.creadoEn)}</p>
                {c.respuesta ? (
                  <div className="mt-2 rounded-md bg-indigo-50 px-3 py-2 text-indigo-900">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">RRHH</p>
                    <p className="mt-0.5 whitespace-pre-line">{c.respuesta}</p>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-amber-700">Pendiente de respuesta</p>
                )}
              </li>
            ))}
          </ul>
        )}
        {!["descartado", "retirado", "contratado"].includes(p.etapa) && <FormularioConsulta token={token} />}
      </section>

      <p className="text-center text-xs text-zinc-400">Este enlace es personal. No lo compartas.</p>
    </div>
  );
}
