import Link from "next/link";
import { Card, EstadoPlazaBadge, PageHeader } from "@/components/ui";
import { actividad, candidatos, getArea, llamadas, plazas } from "@/lib/data";

const iconoTipo: Record<string, string> = {
  email: "✉",
  llamada: "☎",
  recordatorio: "⏰",
  plaza: "＋",
  filtro: "⚑",
  agenda: "▦",
};

export default function ResumenPage() {
  const abiertas = plazas.filter((p) => p.estado !== "cubierta").length;
  const completadas = llamadas.filter((l) => l.estado === "completada").length;
  const agendadas = llamadas.filter((l) => l.estado === "agendada").length;

  const kpis = [
    { label: "Plazas abiertas", valor: abiertas, nota: `${plazas.filter((p) => p.estado === "solicitada").length} por completar` },
    { label: "Candidatos activos", valor: candidatos.filter((c) => c.etapa !== "descartado").length, nota: "Filtrados por IA" },
    { label: "Llamadas IA completadas", valor: completadas, nota: `${agendadas} agendadas` },
    { label: "Horas ahorradas (mes)", valor: "36 h", nota: "Estimado vs. proceso manual" },
  ];

  const flujo = [
    { paso: "1", titulo: "Jefe solicita plaza", texto: "Desde Claude, Slack o el panel. La IA pregunta área, salario, beneficios y responsabilidades." },
    { paso: "2", titulo: "Plaza lista y publicada", texto: "RRHH aprueba y genera un enlace público con las plazas listas." },
    { paso: "3", titulo: "Filtro y agenda", texto: "La IA evalúa los CV, agenda llamadas y envía recordatorios automáticos." },
    { paso: "4", titulo: "Llamada con IA", texto: "La IA llama, resuelve dudas y deja un resumen con datos para el reclutador." },
  ];

  return (
    <>
      <PageHeader
        titulo="Buenos días, equipo de RRHH"
        descripcion="Esto es lo que la automatización hizo por ti desde ayer."
        accion={
          <Link href="/nueva-plaza" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Crear plaza con IA
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label} className="p-4">
            <p className="text-xs text-zinc-500">{k.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{k.valor}</p>
            <p className="mt-1 text-xs text-zinc-400">{k.nota}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-6 p-5">
        <h2 className="text-sm font-semibold">Flujo automatizado de reclutamiento</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-4">
          {flujo.map((f) => (
            <div key={f.paso} className="relative rounded-lg bg-zinc-50 p-4">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">{f.paso}</span>
              <p className="mt-2 text-sm font-medium">{f.titulo}</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">{f.texto}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3">
            <h2 className="text-sm font-semibold">Plazas recientes</h2>
            <Link href="/areas" className="text-xs text-indigo-600 hover:underline">Ver todas</Link>
          </div>
          <ul className="divide-y divide-zinc-100">
            {plazas.slice(0, 6).map((p) => (
              <li key={p.id}>
                <Link href={`/plazas/${p.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-zinc-50">
                  <div>
                    <p className="text-sm font-medium">{p.titulo}</p>
                    <p className="text-xs text-zinc-500">
                      {getArea(p.area)?.nombre} · solicitada vía {p.canal} por {p.solicitante}
                    </p>
                  </div>
                  <EstadoPlazaBadge estado={p.estado} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="lg:col-span-2">
          <div className="border-b border-zinc-100 px-5 py-3">
            <h2 className="text-sm font-semibold">Actividad automática</h2>
          </div>
          <ul className="space-y-4 px-5 py-4">
            {actividad.map((a, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs text-indigo-600">{iconoTipo[a.tipo]}</span>
                <div>
                  <p className="text-sm leading-snug text-zinc-700">{a.texto}</p>
                  <p className="mt-0.5 text-xs text-zinc-400">{a.hora}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
