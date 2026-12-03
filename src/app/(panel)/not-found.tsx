import Link from "next/link";
import { Card } from "@/components/ui";

export default function NoEncontrado() {
  return (
    <Card className="mx-auto mt-16 max-w-md p-8 text-center">
      <p className="text-sm font-semibold text-indigo-600">404</p>
      <h1 className="mt-2 text-lg font-semibold text-zinc-900">No encontramos lo que buscas</h1>
      <p className="mt-2 text-sm text-zinc-500">Puede que no exista o que no tengas acceso.</p>
      <Link href="/plazas" className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
        Ir a plazas
      </Link>
    </Card>
  );
}
