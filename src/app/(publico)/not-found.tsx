import Link from "next/link";

export default function NoEncontradoPublico() {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-xl border border-zinc-200 bg-white p-8 text-center">
      <p className="text-sm font-semibold text-indigo-600">404</p>
      <h1 className="mt-2 text-lg font-semibold text-zinc-900">No encontramos esta página</h1>
      <p className="mt-2 text-sm text-zinc-500">La plaza puede haber cerrado o el enlace no es válido. Si es tu enlace de postulación, revisa el correo que te enviamos.</p>
      <Link href="/empleos" className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
        Ver plazas disponibles
      </Link>
    </div>
  );
}
