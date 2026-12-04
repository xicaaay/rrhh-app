"use client";

import { useActionState, useRef } from "react";
import { useFormStatus } from "react-dom";

type Resultado = { error?: string; ok?: boolean } | undefined;

/** Formulario para una server action con estado: muestra error/éxito y opcionalmente se limpia. */
export function FormAccion({
  accion,
  children,
  className,
  exito,
  limpiar = false,
}: {
  accion: (prev: Resultado, fd: FormData) => Promise<Resultado>;
  children: React.ReactNode;
  className?: string;
  exito?: string;
  limpiar?: boolean;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [estado, act] = useActionState(async (prev: Resultado, fd: FormData) => {
    const r = await accion(prev, fd);
    if (r?.ok && limpiar) ref.current?.reset();
    return r;
  }, undefined);
  return (
    <form ref={ref} action={act} className={className}>
      {children}
      {estado?.error && <p role="alert" className="w-full text-sm text-rose-700">{estado.error}</p>}
      {estado?.ok && exito && <p className="w-full text-sm text-emerald-700">{exito}</p>}
    </form>
  );
}

export function BotonEnviar({ children, className, pendiente = "Guardando…" }: { children: React.ReactNode; className?: string; pendiente?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className={className ?? "rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"}
    >
      {pending ? pendiente : children}
    </button>
  );
}
