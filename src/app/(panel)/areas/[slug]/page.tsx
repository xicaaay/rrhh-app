import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, EstadoPlazaBadge, PageHeader } from "@/components/ui";
import { areas, candidatosDePlaza, getArea, plazasDeArea, quetzales } from "@/lib/data";

export function generateStaticParams() {
  return areas.map((a) => ({ slug: a.slug }));
}

export default async function AreaPage({ params }: PageProps<"/areas/[slug]">) {
  const { slug } = await params;
  const area = getArea(slug);
  if (!area) notFound();
  const ps = plazasDeArea(slug);

  return (
    <>
      <Link href="/areas" className="text-xs text-zinc-500 hover:text-zinc-900">← Áreas</Link>
      <PageHeader
        titulo={area.nombre}
        descripcion={`${area.descripcion} Responsable: ${area.responsable}.`}
        accion={
          <Link href="/nueva-plaza" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Nueva plaza en {area.nombre}
          </Link>
        }
      />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-zinc-100 text-left text-xs text-zinc-500">
            <tr>
              <th className="px-5 py-3 font-medium">Plaza</th>
              <th className="px-5 py-3 font-medium">Salario</th>
              <th className="px-5 py-3 font-medium">Modalidad</th>
              <th className="px-5 py-3 font-medium">Candidatos</th>
              <th className="px-5 py-3 font-medium">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {ps.map((p) => (
              <tr key={p.id} className="hover:bg-zinc-50">
                <td className="px-5 py-3">
                  <Link href={`/plazas/${p.id}`} className="font-medium hover:text-indigo-600">{p.titulo}</Link>
                  <p className="text-xs text-zinc-400">{p.id} · vía {p.canal} · {p.fechaSolicitud}</p>
                </td>
                <td className="px-5 py-3 tabular-nums">{quetzales(p.salarioMin)} – {quetzales(p.salarioMax)}</td>
                <td className="px-5 py-3">{p.modalidad}</td>
                <td className="px-5 py-3 tabular-nums">{candidatosDePlaza(p.id).length}</td>
                <td className="px-5 py-3"><EstadoPlazaBadge estado={p.estado} /></td>
              </tr>
            ))}
            {ps.length === 0 && (
              <tr><td colSpan={5} className="px-5 py-8 text-center text-zinc-500">Aún no hay plazas en esta área.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </>
  );
}
