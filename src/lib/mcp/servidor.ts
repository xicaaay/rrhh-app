/**
 * Servidor MCP de RRHH. Se construye por petición con el usuario autenticado:
 * las herramientas disponibles dependen de su rol, y todas pasan por la capa
 * de servicios (mismos permisos y auditoría que el panel, canal "claude_mcp").
 */
import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { schema as s } from "@/lib/db/tipos";
import * as C from "@/lib/servicios/candidatos";
import * as P from "@/lib/servicios/plazas";

const CANAL = "claude_mcp" as const;

export type UsuarioMcp = { id: string; nombre: string; rol: "admin" | "user"; areaId: string | null };

/** Respuesta estándar: JSON legible para el modelo. */
const ok = (datos: unknown): CallToolResult => ({
  content: [{ type: "text", text: JSON.stringify(datos, null, 2) }],
});

/** Los errores de dominio vuelven como error de herramienta (Claude los ve y puede corregir). */
async function ejecutar(fn: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    return ok(await fn());
  } catch (e) {
    if (e instanceof P.ErrorDominio) {
      return { isError: true, content: [{ type: "text", text: `${e.codigo}: ${e.message}` }] };
    }
    console.error("[mcp] error inesperado", e);
    return { isError: true, content: [{ type: "text", text: "Error interno del servidor RRHH" }] };
  }
}

const urlPlaza = (id: string) => `${process.env.APP_URL ?? "http://localhost:3000"}/plazas/${id}`;

const refPlaza = z.string().describe('Código de la plaza (ej. "PLZ-0001") o su id');
const lista = z.array(z.string()).optional();
const ESTADOS = s.estadoPlaza.enumValues;

export function crearServidorMcp(usuario: UsuarioMcp) {
  const actor: P.Actor = { id: usuario.id, rol: usuario.rol, areaId: usuario.areaId };
  const esAdmin = usuario.rol === "admin";

  const server = new McpServer(
    { name: "rrhh", version: "1.0.0" },
    {
      instructions: [
        `Conectado como ${usuario.nombre} (${esAdmin ? "RRHH / administrador" : "solicitante"}).`,
        "Sistema de solicitud de plazas y reclutamiento. Moneda por defecto: GTQ (quetzales).",
        "Para crear una plaza se necesitan como mínimo: área, nombre de la plaza y salario. " +
          "Pregunta también beneficios y responsabilidades antes de crearla si el usuario no los dio.",
        "Salario: puede ser un monto fijo (solo salarioMin) o un rango (salarioMin y salarioMax).",
        esAdmin
          ? "Como RRHH puedes aprobar, rechazar (con motivo), pedir ajustes (con motivo), publicar y eliminar plazas, " +
            "agregar notas internas y analizar candidatos. Para evaluar a un candidato usa `expediente_candidato`, " +
            "compara sus respuestas contra la descripción del puesto, los requisitos y las notas internas de RRHH, " +
            "y si el usuario lo confirma guarda el resultado con `guardar_analisis_candidato`."
          : "Como solicitante solo ves y gestionas las plazas que tú solicitaste, para tu área.",
      ].join("\n"),
    },
  );

  // ─── Herramientas comunes ─────────────────────────────────────────────

  server.registerTool(
    "catalogo",
    {
      title: "Áreas y puestos disponibles",
      description: "Lista las áreas y puestos base en los que el usuario puede solicitar plazas.",
      annotations: { readOnlyHint: true },
    },
    () => ejecutar(() => P.catalogoParaSolicitud(actor)),
  );

  server.registerTool(
    "crear_plaza",
    {
      title: "Solicitar una plaza",
      description:
        "Crea una solicitud de plaza y la envía a RRHH (o la guarda como borrador). " +
        "Confirma los datos con el usuario antes de llamarla.",
      inputSchema: {
        area: z.string().optional().describe("Nombre o slug del área (CODE, INFLUMEDIA, SMARTDS). Por defecto, el área del usuario."),
        puesto: z.string().optional().describe("Puesto base del catálogo, si aplica (ej. \"Full Stack Developer\")"),
        titulo: z.string().describe("Nombre de la plaza"),
        salarioMin: z.number().positive().describe("Salario mensual; si es un rango, el mínimo"),
        salarioMax: z.number().positive().optional().describe("Máximo del rango; omitir si es monto fijo"),
        beneficios: lista,
        responsabilidades: lista,
        requisitos: lista,
        descripcion: z.string().optional(),
        vacantes: z.number().int().min(1).optional(),
        modalidad: z.enum(s.modalidad.enumValues).optional(),
        ubicacion: z.string().optional(),
        justificacion: z.string().optional(),
        borrador: z.boolean().optional().describe("true para guardar sin enviar a RRHH"),
      },
    },
    (a) =>
      ejecutar(async () => {
        const areaId = a.area ? await P.resolverAreaId(a.area) : actor.areaId;
        if (!areaId) throw new P.ErrorDominio("invalido", "Indica el área de la plaza");
        const plaza = await P.crearSolicitud(
          actor,
          {
            areaId,
            puestoId: await P.resolverPuestoId(areaId, a.puesto),
            titulo: a.titulo,
            salarioMin: a.salarioMin,
            salarioMax: a.salarioMax,
            beneficios: a.beneficios,
            responsabilidades: a.responsabilidades,
            requisitos: a.requisitos,
            descripcion: a.descripcion,
            vacantes: a.vacantes,
            modalidad: a.modalidad,
            ubicacion: a.ubicacion,
            justificacion: a.justificacion,
            borrador: a.borrador ?? false,
          },
          CANAL,
        );
        return { ...plaza, url: urlPlaza(plaza.id) };
      }),
  );

  server.registerTool(
    "listar_plazas",
    {
      title: "Listar plazas",
      description: esAdmin
        ? "Lista todas las plazas, opcionalmente filtradas por estado o área."
        : "Lista las plazas que solicitó el usuario, opcionalmente por estado.",
      inputSchema: {
        estado: z.enum(ESTADOS).optional(),
        area: z.string().optional().describe("Nombre o slug del área"),
      },
      annotations: { readOnlyHint: true },
    },
    (a) =>
      ejecutar(async () =>
        P.listarPlazas(actor, { estado: a.estado, areaId: a.area ? await P.resolverAreaId(a.area) : undefined }),
      ),
  );

  server.registerTool(
    "ver_plaza",
    {
      title: "Detalle y seguimiento de una plaza",
      description:
        "Devuelve los datos de la plaza, su historial de estados (seguimiento), las acciones posibles" +
        (esAdmin ? " y las notas internas de RRHH." : "."),
      inputSchema: { plaza: refPlaza },
      annotations: { readOnlyHint: true },
    },
    (a) =>
      ejecutar(async () => {
        const plaza = await P.obtenerPlaza(actor, await P.resolverPlazaId(a.plaza));
        return {
          ...plaza,
          accionesDisponibles: P.accionesDisponibles(actor, plaza),
          puedeEditar: P.puedeEditar(actor, plaza),
          url: urlPlaza(plaza.id),
        };
      }),
  );

  server.registerTool(
    "editar_plaza",
    {
      title: "Editar una plaza",
      description: "Modifica campos de una solicitud. El solicitante solo puede editar en borrador o cuando RRHH pidió ajustes.",
      inputSchema: {
        plaza: refPlaza,
        titulo: z.string().optional(),
        salarioMin: z.number().positive().optional(),
        salarioMax: z.number().positive().optional(),
        beneficios: lista,
        responsabilidades: lista,
        requisitos: lista,
        descripcion: z.string().optional(),
        vacantes: z.number().int().min(1).optional(),
        modalidad: z.enum(s.modalidad.enumValues).optional(),
        ubicacion: z.string().optional(),
        justificacion: z.string().optional(),
      },
    },
    ({ plaza, ...cambios }) =>
      ejecutar(async () => {
        const id = await P.resolverPlazaId(plaza);
        const definidos = Object.fromEntries(Object.entries(cambios).filter(([, v]) => v !== undefined));
        await P.editarSolicitud(actor, id, definidos, CANAL);
        return { ok: true, url: urlPlaza(id) };
      }),
  );

  server.registerTool(
    "cambiar_estado_plaza",
    {
      title: "Cambiar el estado de una plaza",
      description: esAdmin
        ? "Aprobar (aprobada), rechazar (rechazada, requiere comentario), pedir ajustes (en_revision, requiere comentario), " +
          "publicar (publicada), en_proceso, cubierta o cancelada. Usa ver_plaza para conocer las acciones posibles."
        : "Enviar a RRHH (solicitada) o cancelar (cancelada) una solicitud propia.",
      inputSchema: {
        plaza: refPlaza,
        estado: z.enum(ESTADOS),
        comentario: z.string().optional().describe("Motivo o comentario visible para el solicitante"),
      },
      annotations: { destructiveHint: false },
    },
    (a) =>
      ejecutar(async () =>
        P.cambiarEstado(actor, await P.resolverPlazaId(a.plaza), a.estado, { comentario: a.comentario, canal: CANAL }),
      ),
  );

  server.registerTool(
    "listar_candidatos",
    {
      title: "Candidatos de una plaza",
      description: "Lista las postulaciones de una plaza" + (esAdmin ? " con el análisis de IA guardado." : "."),
      inputSchema: { plaza: refPlaza },
      annotations: { readOnlyHint: true },
    },
    (a) => ejecutar(async () => P.listarCandidatosDePlaza(actor, await P.resolverPlazaId(a.plaza))),
  );

  if (!esAdmin) return server;

  // ─── Solo RRHH ───────────────────────────────────────────────────────

  server.registerTool(
    "eliminar_plaza",
    {
      title: "Eliminar una plaza",
      description: "Borrado lógico de una plaza (queda en auditoría). Confirma con el usuario antes de llamarla.",
      inputSchema: { plaza: refPlaza },
      annotations: { destructiveHint: true },
    },
    (a) =>
      ejecutar(async () => {
        await P.eliminarPlaza(actor, await P.resolverPlazaId(a.plaza), CANAL);
        return { ok: true };
      }),
  );

  server.registerTool(
    "agregar_nota_interna",
    {
      title: "Agregar nota interna",
      description:
        "Agrega una nota privada de RRHH a una plaza (o a un candidato concreto). " +
        "Las notas se usan como criterios adicionales al analizar candidatos. El solicitante nunca las ve.",
      inputSchema: {
        plaza: refPlaza,
        contenido: z.string(),
        postulacionId: z.string().optional().describe("Si la nota es sobre un candidato específico"),
      },
    },
    (a) =>
      ejecutar(async () =>
        P.agregarNotaInterna(actor, await P.resolverPlazaId(a.plaza), a.contenido, {
          postulacionId: a.postulacionId,
          canal: CANAL,
        }),
      ),
  );

  server.registerTool(
    "buscar_candidatos",
    {
      title: "Buscar candidatos",
      description: "Busca postulaciones por nombre o correo del candidato, opcionalmente dentro de una plaza.",
      inputSchema: { texto: z.string().min(2), plaza: refPlaza.optional() },
      annotations: { readOnlyHint: true },
    },
    (a) =>
      ejecutar(async () =>
        C.buscarCandidatos(actor, a.texto, a.plaza ? await P.resolverPlazaId(a.plaza) : undefined),
      ),
  );

  server.registerTool(
    "expediente_candidato",
    {
      title: "Expediente completo de un candidato",
      description:
        "Devuelve todo lo necesario para evaluar a un candidato: descripción y requisitos de la plaza, notas internas de RRHH, " +
        "respuestas a las preguntas base (vehículo, zona, pretensión salarial, experiencia, disponibilidad, horario) y " +
        "respuestas de cada quiz o prueba técnica junto con la respuesta esperada/correcta y los criterios de calificación.",
      inputSchema: { postulacionId: z.string().describe("Id de la postulación (usa buscar_candidatos o listar_candidatos)") },
      annotations: { readOnlyHint: true },
    },
    (a) => ejecutar(() => C.obtenerExpediente(actor, a.postulacionId)),
  );

  server.registerTool(
    "guardar_analisis_candidato",
    {
      title: "Guardar análisis de IA de un candidato",
      description: "Guarda el puntaje (0-100), la recomendación y el resumen del análisis para que RRHH lo vea en el panel.",
      inputSchema: {
        postulacionId: z.string(),
        puntaje: z.number().int().min(0).max(100),
        recomendacion: z.enum(s.recomendacionIa.enumValues),
        resumen: z.string().describe("Fortalezas, brechas frente a requisitos/notas internas y siguiente paso sugerido"),
      },
    },
    ({ postulacionId, ...analisis }) => ejecutar(() => C.guardarAnalisisIa(actor, postulacionId, analisis, CANAL)),
  );

  return server;
}
