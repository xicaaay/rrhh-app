"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { getArea, plazasPublicables, quetzales } from "@/lib/data";

export function ListadoEmpleos() {
  const params = useSearchParams();
  const ids = params.get("p")?.split(",").filter(Boolean);
  const todas = plazasPublicables();
  const visibles = ids?.length ? todas.filter((p) => ids.includes(p.id)) : todas;
  const [abierta, setAbierta] = useState<string | null>(null);
  const [aplicada, setAplicada] = useState<string | null>(null);

  if (visibles.length === 0) {
    return <p className="py-16 text-center text-sm text-zinc-500">No hay plazas disponibles en este enlace.</p>;
  }

  return (
    <div className="space-y-4">
      {visibles.map((p) => {
        const expandida = abierta === p.id;
        return (
          <div key={p.id} className="rounded-xl border border-zinc-200 bg-white">
            <button
              onClick={() => setAbierta(expandida ? null : p.id)}
              className="flex w-full flex-col gap-2 p-5 text-left sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-indigo-600">{getArea(p.area)?.nombre}</p>
                <h2 className="mt-1 text-lg font-semibold">{p.titulo}</h2>
                <p className="mt-1 text-sm text-zinc-500">
                  {p.modalidad} · {quetzales(p.salarioMin)} – {quetzales(p.salarioMax)} · {p.vacantes} vacante{p.vacantes > 1 ? "s" : ""}
                </p>
              </div>
              <span className="text-sm text-zinc-400">{expandida ? "Ocultar" : "Ver detalles"}</span>
            </button>

            {expandida && (
              <div className="border-t border-zinc-100 p-5">
                <div className="grid gap-6 sm:grid-cols-3">
                  {[
                    ["Responsabilidades", p.responsabilidades],
                    ["Requisitos", p.requisitos],
                    ["Beneficios", p.beneficios],
                  ].map(([t, items]) => (
                    <div key={t as string}>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{t as string}</h3>
                      <ul className="mt-2 space-y-1 text-sm text-zinc-700">
                        {(items as string[]).map((i) => <li key={i}>• {i}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
                {aplicada === p.id ? (
                  <div className="mt-6 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">
                    ¡Gracias por aplicar! Recibirás un correo de confirmación y, si tu perfil coincide, un enlace para agendar una breve llamada.
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setAplicada(p.id);
                    }}
                    className="mt-6 grid gap-3 sm:grid-cols-2"
                  >
                    <input required placeholder="Nombre completo" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-indigo-500" />
                    <input required type="email" placeholder="Correo electrónico" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-indigo-500" />
                    <input required placeholder="Teléfono" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-indigo-500" />
                    <input type="file" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm file:mr-3 file:rounded file:border-0 file:bg-zinc-100 file:px-2 file:py-1 file:text-xs" />
                    <button type="submit" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 sm:col-span-2">
                      Aplicar a esta plaza
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
