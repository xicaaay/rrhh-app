import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EditorEvaluacion } from "@/components/configuracion/editor-evaluacion";
import { preguntaVacia } from "@/components/configuracion/modelo-evaluacion";
import { Cargando } from "@/components/plazas/badges";
import { getActor } from "@/lib/auth/dal";
import { obtenerConfiguracion } from "@/lib/servicios/configuracion-plaza";
import { ErrorDominio, esUuid } from "@/lib/servicios/plazas";

export default function NuevaEvaluacionPage({ params }: PageProps<"/plazas/[id]/configuracion/evaluacion/nueva">) {
  return (
    <Suspense fallback={<Cargando alto="h-96" />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Pick<PageProps<"/plazas/[id]/configuracion/evaluacion/nueva">, "params">) {
  const { id } = await params;
  const { actor } = await getActor();
  if (!esUuid(id)) notFound();
  try {
    await obtenerConfiguracion(actor, id); // valida RRHH o dueño de la plaza
  } catch (e) {
    if (e instanceof ErrorDominio) notFound();
    throw e;
  }
  return (
    <div className="max-w-3xl">
      <Link href={`/plazas/${id}/configuracion`} className="text-xs text-zinc-500 hover:text-zinc-900">← Formulario y evaluaciones</Link>
      <h1 className="mb-6 mt-2 text-2xl font-semibold tracking-tight">Nueva evaluación</h1>
      <EditorEvaluacion
        plazaId={id}
        inicial={{
          tipo: "cuestionario",
          titulo: "",
          instrucciones: "",
          lectura: "",
          tiempoLimiteMinutos: "",
          diasParaEntregar: "3",
          permiteAdjuntos: false,
          criteriosCalificacion: "",
          activa: true,
          preguntas: [preguntaVacia()],
        }}
      />
    </div>
  );
}
