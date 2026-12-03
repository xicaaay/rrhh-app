import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { areas, candidatosDePlaza, plazasDeArea } from "@/lib/data";

export default function AreasPage() {
  return (
    <>
      <PageHeader
        titulo="Áreas"
        descripcion="Cada área agrupa las plazas que solicitan sus jefes."
        accion={
          <button className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50">
            Nueva área
          </button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {areas.map((a) => {
          const ps = plazasDeArea(a.slug);
          const abiertas = ps.filter((p) => p.estado !== "cubierta").length;
          const cands = ps.reduce((n, p) => n + candidatosDePlaza(p.id).length, 0);
          return (
            <Link key={a.slug} href={`/areas/${a.slug}`}>
              <Card className="h-full p-5 transition-shadow hover:shadow-md">
                <h2 className="font-semibold">{a.nombre}</h2>
                <p className="mt-1 text-sm text-zinc-500">{a.descripcion}</p>
                <p className="mt-3 text-xs text-zinc-400">Responsable: {a.responsable}</p>
                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-zinc-100 pt-4 text-center">
                  <div>
                    <p className="text-lg font-semibold tabular-nums">{ps.length}</p>
                    <p className="text-[11px] text-zinc-500">Plazas</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold tabular-nums">{abiertas}</p>
                    <p className="text-[11px] text-zinc-500">Abiertas</p>
                  </div>
                  <div>
                    <p className="text-lg font-semibold tabular-nums">{cands}</p>
                    <p className="text-[11px] text-zinc-500">Candidatos</p>
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </>
  );
}
