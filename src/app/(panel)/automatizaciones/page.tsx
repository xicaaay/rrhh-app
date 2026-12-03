import { Card, PageHeader } from "@/components/ui";
import { automatizaciones } from "@/lib/data";

export default function AutomatizacionesPage() {
  return (
    <>
      <PageHeader
        titulo="Automatizaciones"
        descripcion="Reglas que reemplazan las tareas manuales de RRHH: correos, recordatorios, filtros y seguimiento."
      />
      <div className="space-y-3">
        {automatizaciones.map((a) => (
          <Card key={a.nombre} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <p className="text-sm font-medium">{a.nombre}</p>
              <p className="mt-1 text-xs text-zinc-500">
                <span className="font-medium text-zinc-700">Cuando</span> {a.disparador.charAt(0).toLowerCase() + a.disparador.slice(1)} →{" "}
                <span className="font-medium text-zinc-700">entonces</span> {a.accion.charAt(0).toLowerCase() + a.accion.slice(1)}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-xs tabular-nums text-zinc-400">{a.ejecuciones} ejecuciones</span>
              <span
                aria-label={a.activa ? "Activa" : "Inactiva"}
                className={`relative inline-flex h-5 w-9 items-center rounded-full ${a.activa ? "bg-indigo-600" : "bg-zinc-300"}`}
              >
                <span className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${a.activa ? "translate-x-4.5" : "translate-x-0.5"}`} />
              </span>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
