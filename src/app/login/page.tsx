import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Ingresar · RRHH" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 font-bold text-white">R</div>
          <div>
            <h1 className="text-base font-semibold text-zinc-900">RRHH</h1>
            <p className="text-xs text-zinc-500">Ingresa con tu cuenta</p>
          </div>
        </div>
        {/* El placeholder NO es un formulario: así nadie envía uno sin el campo "desde". */}
        <Suspense fallback={<div aria-busy="true" className="h-[218px] animate-pulse rounded-lg bg-zinc-50" />}>
          <FormularioConDestino searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function FormularioConDestino({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { desde } = await searchParams;
  return <FormularioLogin desde={typeof desde === "string" ? desde : undefined} />;
}
