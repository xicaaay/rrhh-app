"use client";

import Link from "next/link";
import { useState } from "react";
import { EstadoPlazaBadge } from "@/components/ui";
import { getArea, plazasPublicables, quetzales } from "@/lib/data";

export function SelectorPublicar() {
  const disponibles = plazasPublicables();
  const [seleccion, setSeleccion] = useState<string[]>(disponibles.map((p) => p.id));
  const [copiado, setCopiado] = useState(false);

  const ruta = `/empleos?p=${seleccion.join(",")}`;

  function alternar(id: string) {
    setCopiado(false);
    setSeleccion((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(window.location.origin + ruta);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-2 lg:col-span-3">
        {disponibles.map((p) => {
          const activo = seleccion.includes(p.id);
          return (
            <label
              key={p.id}
              className={`flex cursor-pointer items-center gap-4 rounded-xl border bg-white p-4 transition-colors ${
                activo ? "border-indigo-300 ring-1 ring-indigo-200" : "border-zinc-200"
              }`}
            >
              <input type="checkbox" checked={activo} onChange={() => alternar(p.id)} className="h-4 w-4 accent-indigo-600" />
              <div className="flex-1">
                <p className="text-sm font-medium">{p.titulo}</p>
                <p className="text-xs text-zinc-500">
                  {getArea(p.area)?.nombre} · {p.modalidad} · {quetzales(p.salarioMin)} – {quetzales(p.salarioMax)}
                </p>
              </div>
              <EstadoPlazaBadge estado={p.estado} />
            </label>
          );
        })}
      </div>

      <div className="lg:col-span-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="text-sm font-semibold">Enlace para compartir</h2>
          <p className="mt-1 text-xs text-zinc-500">
            {seleccion.length} plaza{seleccion.length === 1 ? "" : "s"} seleccionada{seleccion.length === 1 ? "" : "s"}. Comparte el enlace en redes, LinkedIn o portales de empleo.
          </p>
          <div className="mt-4 break-all rounded-lg bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-700">{ruta}</div>
          <div className="mt-4 flex gap-2">
            <button
              onClick={copiar}
              disabled={seleccion.length === 0}
              className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-50 disabled:opacity-40"
            >
              {copiado ? "¡Copiado!" : "Copiar enlace"}
            </button>
            <Link
              href={ruta}
              target="_blank"
              aria-disabled={seleccion.length === 0}
              className={`flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-center text-sm font-medium text-white hover:bg-indigo-700 ${
                seleccion.length === 0 ? "pointer-events-none opacity-40" : ""
              }`}
            >
              Ver página pública
            </Link>
          </div>
          <p className="mt-4 text-xs text-zinc-400">
            Las aplicaciones recibidas desde este enlace entran al filtro IA y a la agenda de llamadas automáticamente.
          </p>
        </div>
      </div>
    </div>
  );
}
