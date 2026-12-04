"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { guardarSolicitud } from "@/app/actions/plazas";
import { ETIQUETAS_SUGERIDAS } from "@/lib/etiquetas";

type Catalogo = {
  areas: { id: string; nombre: string }[];
  puestos: { id: string; areaId: string; nombre: string }[];
};

export type ValoresPlaza = {
  id?: string;
  estado?: string;
  areaId?: string;
  puestoId?: string | null;
  titulo?: string;
  descripcion?: string | null;
  salarioMin?: string;
  salarioMax?: string | null;
  beneficios?: string[];
  responsabilidades?: string[];
  requisitos?: string[];
  vacantes?: number;
  modalidad?: string | null;
  ubicacion?: string | null;
  justificacion?: string | null;
  etiquetas?: string[];
};

const input =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-zinc-50 disabled:text-zinc-500";

const primario = "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60";
const secundario = "rounded-lg border border-indigo-200 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-60";
const terciario = "rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-60";

function Campo({ label, ayuda, children }: { label: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-zinc-700">{label}</span>
      {children}
      {ayuda && <span className="mt-1 block text-xs text-zinc-400">{ayuda}</span>}
    </label>
  );
}

export function FormularioPlaza({
  catalogo,
  valores = {},
  esAdmin = false,
  esPropia = true,
}: {
  catalogo: Catalogo;
  valores?: ValoresPlaza;
  /** RRHH crea y publica directo; el solicitante envía a RRHH. */
  esAdmin?: boolean;
  /** Al editar: la plaza la creó quien edita. */
  esPropia?: boolean;
}) {
  const [estado, accion, pendiente] = useActionState(guardarSolicitud, undefined);
  const editando = Boolean(valores.id);
  const [areaId, setAreaId] = useState(valores.areaId ?? (catalogo.areas.length === 1 ? catalogo.areas[0].id : ""));
  const [titulo, setTitulo] = useState(valores.titulo ?? "");
  const puestos = catalogo.puestos.filter((p) => p.areaId === areaId);

  if (!editando && catalogo.areas.length === 0) {
    return (
      <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">
        Tu usuario no tiene un área asignada. Pide a RRHH que te asigne una para poder solicitar plazas.
      </p>
    );
  }

  return (
    <form action={accion} className="space-y-6">
      {valores.id && <input type="hidden" name="plazaId" value={valores.id} />}
      {editando && <input type="hidden" name="areaId" value={areaId} />}

      <section className="grid gap-4 sm:grid-cols-2">
        <Campo label="Área">
          <select
            name="areaId" required disabled={editando || catalogo.areas.length === 1}
            value={areaId} onChange={(e) => setAreaId(e.target.value)} className={input}
          >
            <option value="">Selecciona un área</option>
            {catalogo.areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
          {!editando && catalogo.areas.length === 1 && <input type="hidden" name="areaId" value={areaId} />}
        </Campo>
        <Campo label="Puesto base (opcional)" ayuda="Usa un puesto del catálogo como punto de partida.">
          <select
            name="puestoId" disabled={editando || !areaId} defaultValue={valores.puestoId ?? ""} className={input}
            onChange={(e) => {
              const p = puestos.find((x) => x.id === e.target.value);
              if (p && !titulo) setTitulo(p.nombre);
            }}
          >
            <option value="">Sin puesto base</option>
            {puestos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </Campo>
      </section>

      <Campo label="Nombre de la plaza">
        <input name="titulo" required minLength={3} maxLength={160} value={titulo} onChange={(e) => setTitulo(e.target.value)} className={input} />
      </Campo>

      <section className="grid gap-4 sm:grid-cols-3">
        <Campo label="Salario (GTQ)" ayuda="Monto fijo, o mínimo si es un rango.">
          <input name="salarioMin" type="number" min={1} step="0.01" required defaultValue={valores.salarioMin ?? ""} className={input} />
        </Campo>
        <Campo label="Salario máximo (opcional)" ayuda="Déjalo vacío si es un monto fijo.">
          <input name="salarioMax" type="number" min={1} step="0.01" defaultValue={valores.salarioMax ?? ""} className={input} />
        </Campo>
        <Campo label="Vacantes" ayuda="Personas a contratar en esta plaza.">
          <input name="vacantes" type="number" min={1} max={50} required defaultValue={valores.vacantes ?? 1} className={input} />
        </Campo>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Campo label="Modalidad">
          <select name="modalidad" defaultValue={valores.modalidad ?? ""} className={input}>
            <option value="">Sin definir</option>
            <option value="presencial">Presencial</option>
            <option value="hibrido">Híbrido</option>
            <option value="remoto">Remoto</option>
          </select>
        </Campo>
        <Campo label="Ubicación (opcional)">
          <input name="ubicacion" maxLength={160} defaultValue={valores.ubicacion ?? ""} className={input} />
        </Campo>
      </section>

      <Campo label="Beneficios" ayuda="Uno por línea.">
        <textarea name="beneficios" rows={4} defaultValue={valores.beneficios?.join("\n")} className={input} />
      </Campo>
      <Campo label="Responsabilidades" ayuda="Una por línea.">
        <textarea name="responsabilidades" rows={5} defaultValue={valores.responsabilidades?.join("\n")} className={input} />
      </Campo>
      <Campo label="Requisitos (opcional)" ayuda="Uno por línea.">
        <textarea name="requisitos" rows={4} defaultValue={valores.requisitos?.join("\n")} className={input} />
      </Campo>
      <Campo label="Descripción (opcional)">
        <textarea name="descripcion" rows={3} defaultValue={valores.descripcion ?? ""} className={input} />
      </Campo>
      <Campo label="Justificación (opcional)" ayuda="¿Por qué se necesita? Ayuda a RRHH a priorizar.">
        <textarea name="justificacion" rows={2} defaultValue={valores.justificacion ?? ""} className={input} />
      </Campo>

      <fieldset>
        <legend className="mb-1 block text-sm font-medium text-zinc-700">Etiquetas (opcional)</legend>
        <div className="flex flex-wrap gap-2">
          {ETIQUETAS_SUGERIDAS.map((e) => (
            <label key={e} className="flex cursor-pointer items-center gap-1.5 rounded-full bg-zinc-50 px-3 py-1 text-xs font-medium text-zinc-700 ring-1 ring-zinc-200 has-[:checked]:bg-indigo-50 has-[:checked]:text-indigo-700 has-[:checked]:ring-indigo-300">
              <input type="checkbox" name="etiquetas" value={e} defaultChecked={valores.etiquetas?.includes(e)} className="h-3.5 w-3.5 accent-indigo-600" />
              {e}
            </label>
          ))}
        </div>
        <input
          name="etiquetasOtras" maxLength={120} placeholder="Otras, separadas por coma"
          defaultValue={valores.etiquetas?.filter((e) => !(ETIQUETAS_SUGERIDAS as readonly string[]).includes(e)).join(", ")}
          className={`${input} mt-2 max-w-sm`}
        />
        <span className="mt-1 block text-xs text-zinc-400">Solo se ven en el panel; el candidato no las ve.</span>
      </fieldset>

      {estado?.error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{estado.error}</p>}

      <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4">
        {editando ? (
          <>
            <button name="intencion" value="guardar" disabled={pendiente} className={primario}>
              Guardar cambios
            </button>
            {esAdmin
              ? valores.estado === "borrador" && esPropia && (
                  <button name="intencion" value="publicar" disabled={pendiente} className={secundario}>
                    Guardar y publicar
                  </button>
                )
              : (valores.estado === "en_revision" || valores.estado === "borrador") && (
                  <button name="intencion" value="enviar" disabled={pendiente} className={secundario}>
                    Guardar y enviar a RRHH
                  </button>
                )}
          </>
        ) : esAdmin ? (
          <>
            <button name="intencion" value="publicar" disabled={pendiente} className={primario}>
              Crear y publicar
            </button>
            <button name="intencion" value="crear" disabled={pendiente} className={secundario} title="Queda aprobada; la publicas cuando quieras">
              Crear sin publicar
            </button>
            <button name="intencion" value="borrador" disabled={pendiente} className={terciario}>
              Guardar borrador
            </button>
          </>
        ) : (
          <>
            <button name="intencion" value="enviar" disabled={pendiente} className={primario}>
              Enviar a RRHH
            </button>
            <button name="intencion" value="borrador" disabled={pendiente} className={terciario}>
              Guardar borrador
            </button>
          </>
        )}
        <Link href={valores.id ? `/plazas/${valores.id}` : "/plazas"} className="ml-auto text-sm text-zinc-500 hover:text-zinc-900">
          Cancelar
        </Link>
        {pendiente && <span className="text-xs text-zinc-400">Guardando…</span>}
      </div>
    </form>
  );
}
