import Link from "next/link";
import { Suspense } from "react";
import { EditorEvaluacion, preguntaVacia } from "@/components/configuracion/editor-evaluacion";
import { Cargando } from "@/components/plazas/badges";
import { requerirAdmin } from "@/lib/auth/dal";

export default function NuevaEvaluacionPage({ params }: PageProps<"/plazas/[id]/configuracion/evaluacion/nueva">) {
  return (
    <Suspense fallback={<Cargando alto="h-96" />}>
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: Pick<PageProps<"/plazas/[id]/configuracion/evaluacion/nueva">, "params">) {
  const { id } = await params;
  await requerirAdmin();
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
