"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const nav = [
  { href: "/", label: "Resumen", icon: "M3 12l9-9 9 9M5 10v10h14V10" },
  { href: "/areas", label: "Áreas y plazas", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/nueva-plaza", label: "Crear plaza con IA", icon: "M12 4v16m8-8H4" },
  { href: "/candidatos", label: "Candidatos", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM4 21v-1a6 6 0 0112 0v1" },
  { href: "/llamadas", label: "Llamadas IA", icon: "M3 5a2 2 0 012-2h2l2 5-2.5 1.5a11 11 0 005 5L13 12l5 2v2a2 2 0 01-2 2A15 15 0 013 5z" },
  { href: "/automatizaciones", label: "Automatizaciones", icon: "M13 2L3 14h9l-1 8 10-12h-9l1-8z" },
  { href: "/publicar", label: "Publicar plazas", icon: "M10 14a4 4 0 005.66 0l3-3a4 4 0 00-5.66-5.66l-1 1M14 10a4 4 0 00-5.66 0l-3 3a4 4 0 005.66 5.66l1-1" },
];

export function Sidebar() {
  const pathname = usePathname();
  const activo = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <aside className="border-b border-zinc-200 bg-white md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
      <div className="flex items-center gap-2 px-5 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">R</div>
        <div>
          <p className="text-sm font-semibold text-zinc-900">RRHH Automatizado</p>
          <p className="text-[11px] text-zinc-400">Nombre provisional · Demo</p>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible">
        {nav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
              activo(item.href) ? "bg-indigo-50 font-medium text-indigo-700" : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
            }`}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
              <path d={item.icon} />
            </svg>
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="mx-3 mt-4 hidden rounded-lg bg-zinc-50 p-3 text-xs text-zinc-500 md:block">
        <p className="font-medium text-zinc-700">Fase 1 · Reclutamiento</p>
        <p className="mt-1">Solicitud de plaza → filtro IA → llamada IA → entrevista → contratación.</p>
      </div>
    </aside>
  );
}
