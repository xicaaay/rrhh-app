import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EditorEvaluacion } from "@/components/configuracion/editor-evaluacion";
import { Cargando } from "@/components/plazas/badges";
import { getActor } from "@/lib/auth/dal";
import { obtenerConfiguracion } from "@/lib/servicios/configuracion-plaza";
import { ErrorDominio, esUuid } from "@/lib/servicios/plazas";

type Props = PageProps<"/plazas/[id]/configuracion/evaluacion/[evaluacionId]">;

export default function EditarEvaluacionPage({ params }: Props) {
  return (
    <Suspense fallback={<Cargando alto="h-96" />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Pick<Props, "params">) {
  const { id, evaluacionId } = await params;
  const { actor } = await getActor();
  if (!esUuid(id) || !esUuid(evaluacionId)) notFound();
  let config;
  try {
    config = await obtenerConfiguracion(actor, id);
  } catch (e) {
    if (e instanceof ErrorDominio) notFound();
    throw e;
  }
  const e = config.evaluaciones.find((x) => x.id === evaluacionId);
  if (!e) notFound();

  return (
    <div className="max-w-3xl">
      <Link href={`/plazas/${id}/configuracion`} className="text-xs text-zinc-500 hover:text-zinc-900">← Formulario y evaluaciones</Link>
      <h1 className="mb-2 mt-2 text-2xl font-semibold tracking-tight">Editar evaluación</h1>
      {e.asignaciones > 0 && (
        <p className="mb-6 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Ya se envió a {e.asignaciones} candidato(s). Los cambios aplican a quienes aún no la responden; las respuestas ya enviadas conservan el texto original.
        </p>
      )}
      <EditorEvaluacion
        plazaId={id}
        inicial={{
          id: e.id,
          tipo: e.tipo,
          titulo: e.titulo,
          instrucciones: e.instrucciones ?? "",
          lectura: e.lectura ?? "",
          tiempoLimiteMinutos: e.tiempoLimiteMinutos?.toString() ?? "",
          diasParaEntregar: e.diasParaEntregar?.toString() ?? "",
          permiteAdjuntos: e.permiteAdjuntos,
          criteriosCalificacion: e.criteriosCalificacion ?? "",
          activa: e.activa,
          preguntas: e.preguntas.map((p) => {
            const correctas = new Set(Array.isArray(p.respuestaCorrecta) ? p.respuestaCorrecta : p.respuestaCorrecta ? [p.respuestaCorrecta] : []);
            return {
              id: p.id,
              clave: p.id,
              texto: p.texto,
              tipo: p.tipo,
              opcionesTexto:
                p.tipo === "opcion_unica" || p.tipo === "opcion_multiple"
                  ? (p.opciones ?? []).map((o) => `${correctas.has(o.valor) ? "* " : ""}${o.etiqueta}`).join("\n")
                  : "",
              valoresOriginales: Object.fromEntries((p.opciones ?? []).map((o) => [o.etiqueta, o.valor])),
              respuestaEsperada: p.tipo === "si_no" ? (typeof p.respuestaCorrecta === "string" ? p.respuestaCorrecta : "") : p.respuestaEsperada ?? "",
              puntaje: String(Number(p.puntaje)),
              obligatoria: p.obligatoria,
            };
          }),
        }}
      />
    </div>
  );
}
