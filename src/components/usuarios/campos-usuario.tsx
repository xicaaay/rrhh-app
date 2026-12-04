import { claseInput } from "@/components/formularios/campo-pregunta";

export type ValoresUsuario = { nombre?: string; rol?: string; areaId?: string | null; cargo?: string | null };

/** Campos comunes de crear/editar usuario (sin estado). */
export function CamposUsuario({ areas, valores = {} }: { areas: { id: string; nombre: string }[]; valores?: ValoresUsuario }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-zinc-700">Nombre</span>
        <input name="nombre" required minLength={3} maxLength={160} defaultValue={valores.nombre} className={claseInput} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-zinc-700">Cargo (opcional)</span>
        <input name="cargo" maxLength={160} defaultValue={valores.cargo ?? ""} className={claseInput} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-zinc-700">Rol</span>
        <select name="rol" defaultValue={valores.rol ?? "user"} className={claseInput}>
          <option value="user">Solicitante (solo su área y sus plazas)</option>
          <option value="admin">RRHH (acceso completo)</option>
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-zinc-700">Área</span>
        <select name="areaId" defaultValue={valores.areaId ?? ""} className={claseInput}>
          <option value="">Sin área (solo RRHH)</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
        </select>
      </label>
    </div>
  );
}
