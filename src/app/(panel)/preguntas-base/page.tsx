import type { Metadata } from "next";
import { Suspense } from "react";
import {
  activarPreguntaBaseAccion,
  crearPreguntaBaseAccion,
  editarPreguntaBaseAccion,
  eliminarPreguntaBaseAccion,
  moverPreguntaBaseAccion,
} from "@/app/actions/preguntas-base";
import { FormPregunta } from "@/components/configuracion/pregunta-extra-form";
import { BotonEnviar, FormAccion } from "@/components/form-accion";
import { Cargando } from "@/components/plazas/badges";
import { Card, PageHeader, Pill } from "@/components/ui";
import { requerirAdmin } from "@/lib/auth/dal";
import { TIPO_PREGUNTA } from "@/lib/etiquetas";
import { listarPreguntasBase } from "@/lib/servicios/preguntas-base";

export const metadata: Metadata = { title: "Preguntas base · RRHH" };

export default function PreguntasBasePage() {
  return (
    <>
      <PageHeader
        titulo="Preguntas base"
        descripcion="Se piden en el formulario de postulación de todas las plazas. Las del sistema son fijas; las demás las administra RRHH."
      />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido />
      </Suspense>
    </>
  );
}

const botonMini = "rounded-md px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40";

async function Contenido() {
  const u = await requerirAdmin();
  const preguntas = await listarPreguntasBase({ id: u.id, rol: u.rol, areaId: u.areaId });
  const sistema = preguntas.filter((p) => p.sistema);
  const propias = preguntas.filter((p) => !p.sistema);

  return (
    <div className="space-y-6">
      <Card>
        <div className="border-b border-zinc-100 px-5 py-3">
          <h2 className="text-sm font-semibold">Del sistema</h2>
          <p className="text-xs text-zinc-500">Fijas: siempre van primero y no se pueden editar ni quitar.</p>
        </div>
        <ul className="divide-y divide-zinc-100">
          {sistema.map((p, i) => (
            <li key={p.id} className="flex items-start gap-3 px-5 py-3">
              <span className="w-5 pt-0.5 text-xs tabular-nums text-zinc-400">{i + 1}.</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm">{p.texto}{p.obligatoria && <span className="text-rose-500"> *</span>}</p>
                <p className="text-xs text-zinc-500">{resumen(p)}</p>
              </div>
              <Pill clase="bg-zinc-100 text-zinc-600 ring-zinc-200">🔒 Sistema</Pill>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <div className="border-b border-zinc-100 px-5 py-3">
          <h2 className="text-sm font-semibold">Agregadas por RRHH ({propias.length})</h2>
          <p className="text-xs text-zinc-500">Aparecen después de las del sistema, en este orden, en todas las plazas.</p>
        </div>
        {propias.length === 0 ? (
          <p className="px-5 py-6 text-sm text-zinc-500">Todavía no hay preguntas base propias.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {propias.map((p, i) => (
              <li key={p.id} className={`px-5 py-3 ${p.activa ? "" : "bg-zinc-50/60"}`}>
                <div className="flex flex-wrap items-start gap-3">
                  <span className="w-5 pt-0.5 text-xs tabular-nums text-zinc-400">{sistema.length + i + 1}.</span>
                  <div className={`min-w-0 flex-1 ${p.activa ? "" : "opacity-50"}`}>
                    <p className="text-sm">{p.texto}{p.obligatoria && <span className="text-rose-500"> *</span>}</p>
                    <p className="text-xs text-zinc-500">
                      {resumen(p)} · {p.respuestas === 1 ? "1 respuesta" : `${p.respuestas} respuestas`}
                    </p>
                  </div>
                  {!p.activa && <Pill clase="bg-zinc-100 text-zinc-500 ring-zinc-200">Inactiva</Pill>}
                  <div className="flex items-center gap-1">
                    <AccionMini accion={moverPreguntaBaseAccion} id={p.id} extra={{ direccion: "arriba" }} titulo="Subir" deshabilitada={i === 0}>↑</AccionMini>
                    <AccionMini accion={moverPreguntaBaseAccion} id={p.id} extra={{ direccion: "abajo" }} titulo="Bajar" deshabilitada={i === propias.length - 1}>↓</AccionMini>
                    <AccionMini accion={activarPreguntaBaseAccion} id={p.id} extra={{ activa: String(!p.activa) }}>
                      {p.activa ? "Desactivar" : "Activar"}
                    </AccionMini>
                    {p.respuestas === 0 && (
                      <AccionMini accion={eliminarPreguntaBaseAccion} id={p.id} peligro>Eliminar</AccionMini>
                    )}
                  </div>
                </div>
                <details className="mt-2 pl-8">
                  <summary className="cursor-pointer text-xs text-indigo-700 hover:underline">Editar</summary>
                  <div className="mt-2">
                    <FormPregunta
                      accion={editarPreguntaBaseAccion}
                      ocultos={{ preguntaId: p.id }}
                      boton="Guardar cambios"
                      estructuraFija={p.respuestas > 0}
                      inicial={{
                        texto: p.texto,
                        ayuda: p.ayuda ?? "",
                        tipo: p.tipo,
                        opciones: p.tipo === "si_no" ? "" : (p.opciones ?? []).map((o) => o.etiqueta).join("\n"),
                        obligatoria: p.obligatoria,
                      }}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="mb-1 text-sm font-semibold">Nueva pregunta base</h2>
        <p className="mb-4 text-xs text-zinc-500">
          Se agrega al formulario de todas las plazas. Si solo aplica a una vacante, agrégala desde la plaza, en &quot;Formulario y evaluaciones&quot;.
        </p>
        <FormPregunta accion={crearPreguntaBaseAccion} boton="Agregar pregunta base" />
      </Card>
    </div>
  );
}

function resumen(p: { tipo: keyof typeof TIPO_PREGUNTA; opciones: { etiqueta: string }[] | null }) {
  const opciones = p.opciones && p.tipo !== "si_no" ? ` · ${p.opciones.map((o) => o.etiqueta).join(", ")}` : "";
  return `${TIPO_PREGUNTA[p.tipo]}${opciones}`;
}

function AccionMini({
  accion,
  id,
  extra = {},
  titulo,
  deshabilitada,
  peligro,
  children,
}: {
  accion: Parameters<typeof FormAccion>[0]["accion"];
  id: string;
  extra?: Record<string, string>;
  titulo?: string;
  deshabilitada?: boolean;
  peligro?: boolean;
  children: React.ReactNode;
}) {
  if (deshabilitada) {
    return <button disabled className={botonMini} aria-label={titulo}>{children}</button>;
  }
  return (
    <FormAccion accion={accion} className="contents">
      <input type="hidden" name="preguntaId" value={id} />
      {Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <BotonEnviar className={`${botonMini} ${peligro ? "hover:!bg-rose-50 hover:!text-rose-700" : ""}`} pendiente="…">
        <span aria-label={titulo} title={titulo}>{children}</span>
      </BotonEnviar>
    </FormAccion>
  );
}
