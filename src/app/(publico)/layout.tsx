import Link from "next/link";

const EMPRESA = process.env.EMPRESA_NOMBRE ?? "Trabaja con nosotros";

export default function PublicoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center gap-2 px-4 py-4">
          <Link href="/empleos" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">R</span>
            <span className="text-sm font-semibold text-zinc-900">{EMPRESA}</span>
          </Link>
          <Link href="/empleos" className="ml-auto text-sm text-zinc-500 hover:text-zinc-900">Plazas disponibles</Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
    </div>
  );
}
