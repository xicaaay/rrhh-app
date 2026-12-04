/**
 * Servidor MCP de RRHH. Se construye por petición con el usuario autenticado:
 * las herramientas disponibles dependen de su rol, y todas pasan por la capa
 * de servicios (mismos permisos y auditoría que el panel, canal "claude_mcp").
 */
import "server-only";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { appUrl } from "@/lib/auth/enlace-candidato";
import { z } from "zod";
import { schema as s } from "@/lib/db/tipos";
import * as C from "@/lib/servicios/candidatos";
import * as Cf from "@/lib/servicios/configuracion-plaza";
import * as Po from "@/lib/servicios/postulaciones";
import * as P from "@/lib/servicios/plazas";
import * as PB from "@/lib/servicios/preguntas-base";
import { opcionesDeLineas } from "@/lib/slug";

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

const urlPlaza = (id: string) => `${appUrl()}/plazas/${id}`;

const refPlaza = z.string().describe('Código de la plaza (ej. "PLZ-0001") o su id');
const lista = z.array(z.string()).optional();
const etiquetas = z
  .array(z.string())
  .optional()
  .describe('Etiquetas internas (no las ve el candidato), p. ej. ["URGENTE"], ["BACKUP"], ["REEMPLAZO"], ["NUEVO PUESTO"], ["TEMPORAL"]');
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
      title: esAdmin ? "Crear una plaza" : "Solicitar una plaza",
      description: esAdmin
        ? "RRHH crea la plaza directamente (no pasa por aprobación): con publicar=true queda publicada y visible para " +
          "candidatos; sin él queda aprobada, lista para publicar después; con borrador=true se guarda como borrador. " +
          "Confirma los datos con el usuario antes de llamarla."
        : "Crea una solicitud de plaza y la envía a RRHH (o la guarda como borrador). " +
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
        etiquetas,
        borrador: z.boolean().optional().describe(esAdmin ? "true para guardarla como borrador" : "true para guardar sin enviar a RRHH"),
        ...(esAdmin && { publicar: z.boolean().optional().describe("true para publicarla de una vez") }),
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
            etiquetas: a.etiquetas,
            borrador: a.borrador ?? false,
            publicar: esAdmin && "publicar" in a ? Boolean(a.publicar) : false,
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
        etiqueta: z.string().optional().describe('Etiqueta interna, p. ej. "URGENTE"'),
      },
      annotations: { readOnlyHint: true },
    },
    (a) =>
      ejecutar(async () =>
        P.listarPlazas(actor, {
          estado: a.estado,
          areaId: a.area ? await P.resolverAreaId(a.area) : undefined,
          etiqueta: a.etiqueta,
        }),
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
        etiquetas: etiquetas.describe("Reemplaza las etiquetas internas (lista completa)"),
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
    "duplicar_plaza",
    {
      title: "Duplicar una plaza",
      description:
        "Crea una plaza nueva copiando otra (aunque esté cubierta o cancelada): datos del puesto, preguntas propias del " +
        "formulario y evaluaciones. No copia candidatos. Úsala cuando se necesita contratar de nuevo para el mismo puesto. " +
        "Por defecto queda como borrador; con enviar=true se envía a RRHH. Confirma los cambios con el usuario antes.",
      inputSchema: {
        plaza: refPlaza.describe("Plaza a copiar (código PLZ-0001 o id)"),
        enviar: z.boolean().optional().describe("Solicitante: true para enviarla a RRHH de una vez; si no, queda en borrador"),
        ...(esAdmin && { publicar: z.boolean().optional().describe("RRHH: true para publicar la copia de una vez") }),
        titulo: z.string().optional(),
        salarioMin: z.number().positive().optional(),
        salarioMax: z.number().positive().optional(),
        vacantes: z.number().int().min(1).optional(),
        justificacion: z.string().optional().describe("Motivo de la nueva contratación"),
        descripcion: z.string().optional(),
        modalidad: z.enum(s.modalidad.enumValues).optional(),
        ubicacion: z.string().optional(),
        etiquetas,
      },
    },
    ({ plaza, enviar, ...resto }) =>
      ejecutar(async () => {
        const { publicar, ...cambios } = resto as typeof resto & { publicar?: boolean };
        const definidos = Object.fromEntries(Object.entries(cambios).filter(([, v]) => v !== undefined));
        const nueva = await P.duplicarPlaza(actor, await P.resolverPlazaId(plaza), { cambios: definidos, enviar, publicar }, CANAL);
        return { ...nueva, url: urlPlaza(nueva.id) };
      }),
  );

  server.registerTool(
    "cambiar_estado_plaza",
    {
      title: "Cambiar el estado de una plaza",
      description: esAdmin
        ? "Aprobar (aprobada), rechazar (rechazada, requiere comentario), pedir ajustes (en_revision, requiere comentario), " +
          "publicar (publicada), en_proceso, cubierta o cancelada. Una plaza cubierta se puede reabrir (publicada) si la " +
          "contratación se cayó: conserva sus candidatos. Para una contratación nueva usa duplicar_plaza. " +
          "Al marcarla cubierta o cancelada se guarda un mensaje para los postulantes (mensajeCierre; si se omite, uno " +
          "sugerido) que se muestra en la página pública y en su portal; con notificarPostulantes=true además se les envía " +
          "por correo a quienes siguen en proceso. Confirma con el usuario antes de enviar correos. " +
          "Usa ver_plaza para conocer las acciones posibles."
        : "Enviar a RRHH (solicitada) o cancelar (cancelada) una solicitud propia.",
      inputSchema: {
        plaza: refPlaza,
        estado: z.enum(ESTADOS),
        comentario: z.string().optional().describe("Motivo o comentario visible para el solicitante"),
        mensajeCierre: z.string().optional().describe("Solo al pasar a cubierta/cancelada: mensaje para los postulantes"),
        notificarPostulantes: z
          .boolean()
          .optional()
          .describe("Solo al pasar a cubierta/cancelada: true para enviar el mensaje por correo a los postulantes en proceso"),
      },
      annotations: { destructiveHint: false },
    },
    (a) =>
      ejecutar(async () =>
        P.cambiarEstado(actor, await P.resolverPlazaId(a.plaza), a.estado, {
          comentario: a.comentario,
          canal: CANAL,
          mensajeCierre: a.mensajeCierre,
          notificarPostulantes: a.notificarPostulantes ?? false,
        }),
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

  // ─── Configuración de la plaza: RRHH o el solicitante dueño ─────────

  const opcion = z.object({ valor: z.string().describe("Identificador corto, p. ej. 'a'"), etiqueta: z.string() });

  server.registerTool(
    "ver_configuracion_plaza",
    {
      title: "Formulario y evaluaciones de una plaza",
      description: "Preguntas extra del formulario de postulación y evaluaciones configuradas (con respuestas correctas y criterios).",
      inputSchema: { plaza: refPlaza },
      annotations: { readOnlyHint: true },
    },
    (a) => ejecutar(async () => Cf.obtenerConfiguracion(actor, await P.resolverPlazaId(a.plaza))),
  );

  server.registerTool(
    "agregar_pregunta_formulario",
    {
      title: "Agregar pregunta extra al formulario",
      description: "Agrega una pregunta específica de la plaza al formulario público de postulación (además de las preguntas base, que aplican a todas).",
      inputSchema: {
        plaza: refPlaza,
        texto: z.string(),
        tipo: z.enum(s.tipoPregunta.enumValues).describe("No se admite 'archivo' (el CV ya se pide)"),
        opciones: z.array(opcion).optional().describe("Obligatorio para opcion_unica / opcion_multiple"),
        obligatoria: z.boolean().optional(),
        ayuda: z.string().optional(),
      },
    },
    ({ plaza, ...datos }) => ejecutar(async () => Cf.agregarPreguntaExtra(actor, await P.resolverPlazaId(plaza), datos, CANAL)),
  );

  server.registerTool(
    "guardar_evaluacion",
    {
      title: "Crear o editar una evaluación",
      description:
        "Crea (sin evaluacionId) o reemplaza (con evaluacionId) una evaluación de la plaza: cuestionario, quiz_lectura " +
        "(requiere 'lectura') o prueba_tecnica. En preguntas de opción indica respuestaCorrecta con el 'valor' de la opción " +
        "para calificarlas automáticamente; en abiertas, respuestaEsperada sirve de referencia. Al editar, envía la lista " +
        "completa de preguntas (incluye 'id' en las que se conservan).",
      inputSchema: {
        plaza: refPlaza,
        evaluacionId: z.string().optional(),
        tipo: z.enum(s.tipoEvaluacion.enumValues),
        titulo: z.string(),
        instrucciones: z.string().optional(),
        lectura: z.string().optional(),
        tiempoLimiteMinutos: z.number().int().optional().describe("Cronómetro desde que el candidato la inicia"),
        diasParaEntregar: z.number().int().optional().describe("Días desde que se envía al candidato"),
        permiteAdjuntos: z.boolean().optional(),
        criteriosCalificacion: z.string().optional().describe("Solo RRHH/IA; el candidato no los ve"),
        preguntas: z.array(
          z.object({
            id: z.string().optional(),
            texto: z.string(),
            tipo: z.enum(s.tipoPregunta.enumValues),
            opciones: z.array(opcion).optional(),
            respuestaCorrecta: z.union([z.string(), z.array(z.string())]).optional(),
            respuestaEsperada: z.string().optional(),
            puntaje: z.number().optional(),
            obligatoria: z.boolean().optional(),
          }),
        ),
      },
    },
    ({ plaza, evaluacionId, ...datos }) =>
      ejecutar(async () => Cf.guardarEvaluacion(actor, await P.resolverPlazaId(plaza), datos, { evaluacionId, canal: CANAL })),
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

  // ─── Formulario, evaluaciones y proceso de candidatos ─────────────────

  server.registerTool(
    "listar_preguntas_base",
    {
      title: "Preguntas base del formulario",
      description:
        "Preguntas que se piden al postularse a TODAS las plazas. Las de sistema=true (DPI, vehículo, CV…) son fijas; " +
        "las demás las administra RRHH. Incluye cuántas respuestas tiene cada una.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    () => ejecutar(() => PB.listarPreguntasBase(actor)),
  );

  server.registerTool(
    "agregar_pregunta_base",
    {
      title: "Agregar pregunta base",
      description:
        "Agrega una pregunta al formulario de postulación de TODAS las plazas (después de las del sistema). " +
        "Si solo aplica a una plaza usa agregar_pregunta_formulario. Confirma con el usuario antes de llamarla.",
      inputSchema: {
        texto: z.string(),
        tipo: z.enum(s.tipoPregunta.enumValues).describe("No se admite 'archivo' (el CV ya se pide)"),
        opciones: z.array(z.string()).optional().describe("Etiquetas de las opciones; obligatorio para opcion_unica / opcion_multiple"),
        obligatoria: z.boolean().optional(),
        ayuda: z.string().optional(),
      },
    },
    ({ opciones, ...datos }) =>
      ejecutar(() => PB.crearPreguntaBase(actor, { ...datos, opciones: opcionesDeLineas((opciones ?? []).join("\n")) }, CANAL)),
  );

  server.registerTool(
    "activar_pregunta_base",
    {
      title: "Activar o desactivar una pregunta base",
      description: "Muestra u oculta en el formulario una pregunta base agregada por RRHH (las del sistema no se pueden tocar).",
      inputSchema: { preguntaId: z.string(), activa: z.boolean() },
    },
    (a) => ejecutar(() => PB.cambiarActivaPreguntaBase(actor, a.preguntaId, a.activa, CANAL)),
  );

  server.registerTool(
    "ver_candidato",
    {
      title: "Ficha del candidato",
      description: "Datos, respuestas del formulario, evaluaciones enviadas (con respuestas), dudas y correos de una postulación.",
      inputSchema: { postulacionId: z.string() },
      annotations: { readOnlyHint: true },
    },
    (a) => ejecutar(() => Po.obtenerPostulacion(actor, a.postulacionId, { ocultarDpi: true })),
  );

  server.registerTool(
    "enviar_evaluacion",
    {
      title: "Enviar una evaluación a un candidato",
      description: "Asigna una evaluación de la plaza al candidato y le envía el correo con su enlace. Confirma con el usuario antes.",
      inputSchema: { postulacionId: z.string(), evaluacionId: z.string() },
    },
    (a) => ejecutar(() => Po.asignarEvaluacion(actor, a.postulacionId, a.evaluacionId, CANAL)),
  );

  server.registerTool(
    "reprogramar_evaluacion",
    {
      title: "Ajustar plazo o reabrir una evaluación",
      description:
        "Cambia los días para entregar (desde hoy) y/o los minutos del cronómetro de una evaluación ya enviada a un candidato. " +
        "Si ya estaba entregada, calificada o vencida, la REABRE para que el candidato la corrija y la envíe de nuevo " +
        "(se borra la calificación). Una entrega no se puede modificar a menos que RRHH la reabra. Confirma con el usuario antes.",
      inputSchema: {
        asignacionId: z.string().describe("Id de la evaluación asignada (ver_candidato → evaluaciones[].asignacionId)"),
        dias: z.number().int().nullable().optional().describe("Días desde hoy; null = sin fecha límite; omitir = sin cambio"),
        minutos: z.number().int().nullable().optional().describe("Minutos para este candidato; null = los de la evaluación; omitir = sin cambio"),
        notificar: z.boolean().optional().describe("Enviar correo al candidato (por defecto sí)"),
      },
    },
    ({ asignacionId, ...ajuste }) => ejecutar(() => Po.reprogramarAsignacion(actor, asignacionId, ajuste, CANAL)),
  );

  server.registerTool(
    "cambiar_etapa_candidato",
    {
      title: "Cambiar la etapa de un candidato",
      description: "Mueve al candidato de etapa (en_revision, entrevista, oferta, contratado, descartado…). Con notificar=true se le envía un correo.",
      inputSchema: {
        postulacionId: z.string(),
        etapa: z.enum(s.etapaPostulacion.enumValues),
        notificar: z.boolean().optional(),
        mensaje: z.string().optional().describe("Mensaje personalizado para el correo"),
      },
    },
    (a) => ejecutar(() => Po.cambiarEtapa(actor, a.postulacionId, a.etapa, { notificar: a.notificar, mensaje: a.mensaje, canal: CANAL })),
  );

  server.registerTool(
    "responder_duda_candidato",
    {
      title: "Responder la duda de un candidato",
      description: "Responde una consulta abierta (ver_candidato muestra sus ids). La respuesta se envía por correo.",
      inputSchema: { consultaId: z.string(), respuesta: z.string() },
    },
    (a) => ejecutar(() => Po.responderConsulta(actor, a.consultaId, a.respuesta, CANAL)),
  );

  return server;
}
