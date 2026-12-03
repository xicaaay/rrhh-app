import { Suspense } from "react";
import { NavAdmin } from "@/components/nav-admin";
import { Sidebar } from "@/components/sidebar";
import { UsuarioMenu } from "@/components/usuario-menu";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Sidebar
        navExtra={
          <Suspense fallback={null}>
            <NavAdmin />
          </Suspense>
        }
        usuario={
          <Suspense fallback={<div className="h-14 border-t border-zinc-100" />}>
            <UsuarioMenu />
          </Suspense>
        }
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
    </div>
  );
}
