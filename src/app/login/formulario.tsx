"use client";

import { useActionState } from "react";
import { iniciarSesion } from "@/app/actions/auth";

export function FormularioLogin({ desde }: { desde?: string }) {
  const [estado, accion, pendiente] = useActionState(iniciarSesion, undefined);

  return (
    <form action={accion} className="space-y-4">
      <input type="hidden" name="desde" value={desde ?? ""} />
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium text-zinc-700">Correo</label>
        <input
          id="email" name="email" type="email" autoComplete="email" required
          defaultValue={estado?.email}
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium text-zinc-700">Contraseña</label>
        <input
          id="password" name="password" type="password" autoComplete="current-password" required
          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
      </div>
      {estado?.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{estado.error}</p>
      )}
      <button
        type="submit" disabled={pendiente}
        className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {pendiente ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
