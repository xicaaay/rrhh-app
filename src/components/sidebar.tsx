"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { NAV_ADMIN, NAV_BASE, type ItemNav } from "./nav-items";

/** El ítem activo es el de href más largo que coincide con la ruta. */
function hrefActivo(pathname: string, items: ItemNav[]) {
  return items
    .filter((i) => (i.href === "/" ? pathname === "/" : pathname === i.href || pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

/** Lee la URL actual: debe ir dentro de <Suspense> en rutas dinámicas. */
function NavConRuta({ items }: { items: ItemNav[] }) {
  const pathname = usePathname();
  return <NavLinks items={items} activo={hrefActivo(pathname, [...NAV_BASE, ...NAV_ADMIN])} />;
}

export function Nav({ items }: { items: ItemNav[] }) {
  return (
    <Suspense fallback={<NavLinks items={items} />}>
      <NavConRuta items={items} />
    </Suspense>
  );
}

function NavLinks({ items, activo }: { items: ItemNav[]; activo?: string }) {
  return (
    <>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
            activo === item.href ? "bg-indigo-50 font-medium text-indigo-700" : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
          }`}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
            <path d={item.icon} />
          </svg>
          {item.label}
          {item.badge ? (
            <span className="ml-auto rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold tabular-nums text-amber-800">{item.badge}</span>
          ) : null}
        </Link>
      ))}
    </>
  );
}

export function Sidebar({ usuario, navExtra }: { usuario?: React.ReactNode; navExtra?: React.ReactNode }) {
  return (
    <aside className="border-b border-zinc-200 bg-white md:sticky md:top-0 md:flex md:h-screen md:w-60 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
      <div className="flex items-center gap-2 px-5 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">R</div>
        <div>
          <p className="text-sm font-semibold text-zinc-900">RRHH</p>
          <p className="text-[11px] text-zinc-400">Solicitud y reclutamiento</p>
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-visible">
        <Nav items={NAV_BASE} />
        {navExtra}
      </nav>
      {usuario}
    </aside>
  );
}
