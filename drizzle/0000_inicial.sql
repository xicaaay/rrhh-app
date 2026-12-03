CREATE TYPE "public"."canal" AS ENUM('panel', 'claude_mcp', 'email', 'sistema');--> statement-breakpoint
CREATE TYPE "public"."estado_asignacion" AS ENUM('pendiente', 'enviada', 'en_progreso', 'entregada', 'vencida', 'calificada');--> statement-breakpoint
CREATE TYPE "public"."estado_consulta" AS ENUM('abierta', 'respondida', 'cerrada');--> statement-breakpoint
CREATE TYPE "public"."estado_correo" AS ENUM('en_cola', 'enviado', 'entregado', 'retrasado', 'abierto', 'clic', 'rebotado', 'queja', 'fallido');--> statement-breakpoint
CREATE TYPE "public"."estado_plaza" AS ENUM('borrador', 'solicitada', 'en_revision', 'aprobada', 'rechazada', 'publicada', 'en_proceso', 'cubierta', 'cancelada');--> statement-breakpoint
CREATE TYPE "public"."etapa_postulacion" AS ENUM('aplico', 'en_revision', 'evaluacion_enviada', 'evaluacion_completada', 'entrevista', 'oferta', 'contratado', 'descartado', 'retirado');--> statement-breakpoint
CREATE TYPE "public"."modalidad" AS ENUM('presencial', 'hibrido', 'remoto');--> statement-breakpoint
CREATE TYPE "public"."recomendacion_ia" AS ENUM('avanzar', 'revisar', 'descartar');--> statement-breakpoint
CREATE TYPE "public"."rol_usuario" AS ENUM('admin', 'user');--> statement-breakpoint
CREATE TYPE "public"."tipo_correo" AS ENUM('confirmacion_postulacion', 'invitacion_evaluacion', 'recordatorio_evaluacion', 'actualizacion_estado', 'respuesta_consulta', 'notificacion_solicitud', 'otro');--> statement-breakpoint
CREATE TYPE "public"."tipo_evaluacion" AS ENUM('cuestionario', 'quiz_lectura', 'prueba_tecnica');--> statement-breakpoint
CREATE TYPE "public"."tipo_pregunta" AS ENUM('si_no', 'texto_corto', 'texto_largo', 'numero', 'moneda', 'opcion_unica', 'opcion_multiple', 'archivo', 'fecha');--> statement-breakpoint
CREATE SEQUENCE "public"."plazas_codigo_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "archivos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"storage_key" varchar(500) NOT NULL,
	"nombre_original" varchar(255) NOT NULL,
	"mime_type" varchar(120) NOT NULL,
	"tamano_bytes" integer NOT NULL,
	"subido_por_usuario_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "archivos_storage_key_unique" UNIQUE("storage_key")
);
--> statement-breakpoint
CREATE TABLE "areas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(60) NOT NULL,
	"nombre" varchar(120) NOT NULL,
	"descripcion" text,
	"activa" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "areas_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "asignacion_archivos" (
	"asignacion_id" uuid NOT NULL,
	"archivo_id" uuid NOT NULL,
	CONSTRAINT "asignacion_archivos_asignacion_id_archivo_id_pk" PRIMARY KEY("asignacion_id","archivo_id")
);
--> statement-breakpoint
CREATE TABLE "auditoria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid,
	"canal" "canal" NOT NULL,
	"accion" varchar(60) NOT NULL,
	"entidad" varchar(60) NOT NULL,
	"entidad_id" uuid,
	"detalle" jsonb,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "candidatos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" varchar(160) NOT NULL,
	"email" varchar(255) NOT NULL,
	"telefono" varchar(40),
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "consultas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"postulacion_id" uuid NOT NULL,
	"canal" "canal" DEFAULT 'email' NOT NULL,
	"pregunta" text NOT NULL,
	"respuesta" text,
	"estado" "estado_consulta" DEFAULT 'abierta' NOT NULL,
	"respondida_por_id" uuid,
	"respondida_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "correo_eventos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"correo_id" uuid NOT NULL,
	"tipo" varchar(60) NOT NULL,
	"payload" jsonb NOT NULL,
	"ocurrido_en" timestamp with time zone NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "correos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resend_id" varchar(100),
	"tipo" "tipo_correo" NOT NULL,
	"estado" "estado_correo" DEFAULT 'en_cola' NOT NULL,
	"destinatario" varchar(255) NOT NULL,
	"asunto" varchar(300) NOT NULL,
	"plaza_id" uuid,
	"postulacion_id" uuid,
	"asignacion_id" uuid,
	"error" text,
	"ultimo_evento_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "correos_resend_id_unique" UNIQUE("resend_id")
);
--> statement-breakpoint
CREATE TABLE "evaluacion_archivos" (
	"evaluacion_id" uuid NOT NULL,
	"archivo_id" uuid NOT NULL,
	CONSTRAINT "evaluacion_archivos_evaluacion_id_archivo_id_pk" PRIMARY KEY("evaluacion_id","archivo_id")
);
--> statement-breakpoint
CREATE TABLE "evaluacion_asignaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"postulacion_id" uuid NOT NULL,
	"evaluacion_id" uuid NOT NULL,
	"estado" "estado_asignacion" DEFAULT 'pendiente' NOT NULL,
	"enviada_en" timestamp with time zone,
	"fecha_limite" timestamp with time zone,
	"iniciada_en" timestamp with time zone,
	"entregada_en" timestamp with time zone,
	"comentario_candidato" text,
	"puntaje_obtenido" numeric(6, 2),
	"puntaje_maximo" numeric(6, 2),
	"analisis_ia" text,
	"calificada_por_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evaluacion_preguntas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"evaluacion_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"tipo" "tipo_pregunta" NOT NULL,
	"opciones" jsonb,
	"respuesta_correcta" jsonb,
	"respuesta_esperada" text,
	"puntaje" numeric(6, 2) DEFAULT '1' NOT NULL,
	"obligatoria" boolean DEFAULT true NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evaluacion_respuestas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"asignacion_id" uuid NOT NULL,
	"pregunta_id" uuid,
	"pregunta_texto" text NOT NULL,
	"valor" jsonb,
	"es_correcta" boolean,
	"puntaje_obtenido" numeric(6, 2),
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evaluaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plaza_id" uuid NOT NULL,
	"tipo" "tipo_evaluacion" NOT NULL,
	"titulo" varchar(200) NOT NULL,
	"instrucciones" text,
	"lectura" text,
	"tiempo_limite_minutos" integer,
	"dias_para_entregar" integer,
	"permite_adjuntos" boolean DEFAULT false NOT NULL,
	"criterios_calificacion" text,
	"orden" integer DEFAULT 0 NOT NULL,
	"activa" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notas_internas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plaza_id" uuid NOT NULL,
	"postulacion_id" uuid,
	"autor_id" uuid,
	"contenido" text NOT NULL,
	"usar_en_analisis_ia" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plaza_historial" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plaza_id" uuid NOT NULL,
	"estado_anterior" "estado_plaza",
	"estado_nuevo" "estado_plaza" NOT NULL,
	"usuario_id" uuid,
	"canal" "canal" DEFAULT 'panel' NOT NULL,
	"comentario" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plaza_preguntas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plaza_id" uuid NOT NULL,
	"texto" text NOT NULL,
	"ayuda" text,
	"tipo" "tipo_pregunta" NOT NULL,
	"opciones" jsonb,
	"obligatoria" boolean DEFAULT false NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plazas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"codigo" varchar(20) DEFAULT 'PLZ-' || lpad(nextval('plazas_codigo_seq')::text, 4, '0') NOT NULL,
	"area_id" uuid NOT NULL,
	"puesto_id" uuid,
	"solicitante_id" uuid NOT NULL,
	"canal" "canal" DEFAULT 'panel' NOT NULL,
	"estado" "estado_plaza" DEFAULT 'solicitada' NOT NULL,
	"titulo" varchar(160) NOT NULL,
	"descripcion" text,
	"salario_min" numeric(12, 2) NOT NULL,
	"salario_max" numeric(12, 2),
	"moneda" varchar(3) DEFAULT 'GTQ' NOT NULL,
	"beneficios" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"responsabilidades" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"requisitos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"vacantes" integer DEFAULT 1 NOT NULL,
	"modalidad" "modalidad",
	"ubicacion" varchar(160),
	"justificacion" text,
	"fecha_limite_postulacion" timestamp with time zone,
	"publicada_en" timestamp with time zone,
	"cerrada_en" timestamp with time zone,
	"eliminada_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plazas_codigo_unique" UNIQUE("codigo"),
	CONSTRAINT "plazas_salario_ck" CHECK ("plazas"."salario_max" IS NULL OR "plazas"."salario_max" >= "plazas"."salario_min"),
	CONSTRAINT "plazas_vacantes_ck" CHECK ("plazas"."vacantes" > 0)
);
--> statement-breakpoint
CREATE TABLE "postulaciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plaza_id" uuid NOT NULL,
	"candidato_id" uuid NOT NULL,
	"etapa" "etapa_postulacion" DEFAULT 'aplico' NOT NULL,
	"fuente" varchar(80),
	"cv_archivo_id" uuid,
	"token_acceso_hash" varchar(128),
	"puntaje_ia" integer,
	"recomendacion_ia" "recomendacion_ia",
	"resumen_ia" text,
	"analizado_en" timestamp with time zone,
	"aplico_en" timestamp with time zone DEFAULT now() NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "postulaciones_token_acceso_hash_unique" UNIQUE("token_acceso_hash"),
	CONSTRAINT "postulaciones_puntaje_ck" CHECK ("postulaciones"."puntaje_ia" IS NULL OR "postulaciones"."puntaje_ia" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE TABLE "preguntas_base" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clave" varchar(60) NOT NULL,
	"texto" text NOT NULL,
	"ayuda" text,
	"tipo" "tipo_pregunta" NOT NULL,
	"opciones" jsonb,
	"obligatoria" boolean DEFAULT true NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL,
	"activa" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "preguntas_base_clave_unique" UNIQUE("clave")
);
--> statement-breakpoint
CREATE TABLE "puestos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"area_id" uuid NOT NULL,
	"nombre" varchar(160) NOT NULL,
	"descripcion" text,
	"responsabilidades" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"requisitos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "respuestas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"postulacion_id" uuid NOT NULL,
	"pregunta_base_id" uuid,
	"plaza_pregunta_id" uuid,
	"pregunta_texto" text NOT NULL,
	"valor" jsonb,
	"archivo_id" uuid,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tokens_api" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"nombre" varchar(120) NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"prefijo" varchar(16) NOT NULL,
	"ultimo_uso" timestamp with time zone,
	"expira_en" timestamp with time zone,
	"revocado_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tokens_api_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"nombre" varchar(160) NOT NULL,
	"rol" "rol_usuario" DEFAULT 'user' NOT NULL,
	"cargo" varchar(160),
	"area_id" uuid,
	"activo" boolean DEFAULT true NOT NULL,
	"ultimo_acceso" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "archivos" ADD CONSTRAINT "archivos_subido_por_usuario_id_usuarios_id_fk" FOREIGN KEY ("subido_por_usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asignacion_archivos" ADD CONSTRAINT "asignacion_archivos_asignacion_id_evaluacion_asignaciones_id_fk" FOREIGN KEY ("asignacion_id") REFERENCES "public"."evaluacion_asignaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "asignacion_archivos" ADD CONSTRAINT "asignacion_archivos_archivo_id_archivos_id_fk" FOREIGN KEY ("archivo_id") REFERENCES "public"."archivos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_postulacion_id_postulaciones_id_fk" FOREIGN KEY ("postulacion_id") REFERENCES "public"."postulaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consultas" ADD CONSTRAINT "consultas_respondida_por_id_usuarios_id_fk" FOREIGN KEY ("respondida_por_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correo_eventos" ADD CONSTRAINT "correo_eventos_correo_id_correos_id_fk" FOREIGN KEY ("correo_id") REFERENCES "public"."correos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correos" ADD CONSTRAINT "correos_plaza_id_plazas_id_fk" FOREIGN KEY ("plaza_id") REFERENCES "public"."plazas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correos" ADD CONSTRAINT "correos_postulacion_id_postulaciones_id_fk" FOREIGN KEY ("postulacion_id") REFERENCES "public"."postulaciones"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "correos" ADD CONSTRAINT "correos_asignacion_id_evaluacion_asignaciones_id_fk" FOREIGN KEY ("asignacion_id") REFERENCES "public"."evaluacion_asignaciones"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluacion_archivos" ADD CONSTRAINT "evaluacion_archivos_evaluacion_id_evaluaciones_id_fk" FOREIGN KEY ("evaluacion_id") REFERENCES "public"."evaluaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluacion_archivos" ADD CONSTRAINT "evaluacion_archivos_archivo_id_archivos_id_fk" FOREIGN KEY ("archivo_id") REFERENCES "public"."archivos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluacion_asignaciones" ADD CONSTRAINT "evaluacion_asignaciones_postulacion_id_postulaciones_id_fk" FOREIGN KEY ("postulacion_id") REFERENCES "public"."postulaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluacion_asignaciones" ADD CONSTRAINT "evaluacion_asignaciones_evaluacion_id_evaluaciones_id_fk" FOREIGN KEY ("evaluacion_id") REFERENCES "public"."evaluaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluacion_asignaciones" ADD CONSTRAINT "evaluacion_asignaciones_calificada_por_id_usuarios_id_fk" FOREIGN KEY ("calificada_por_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluacion_preguntas" ADD CONSTRAINT "evaluacion_preguntas_evaluacion_id_evaluaciones_id_fk" FOREIGN KEY ("evaluacion_id") REFERENCES "public"."evaluaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluacion_respuestas" ADD CONSTRAINT "evaluacion_respuestas_pregunta_id_evaluacion_preguntas_id_fk" FOREIGN KEY ("pregunta_id") REFERENCES "public"."evaluacion_preguntas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluacion_respuestas" ADD CONSTRAINT "eval_resp_asignacion_fk" FOREIGN KEY ("asignacion_id") REFERENCES "public"."evaluacion_asignaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluaciones" ADD CONSTRAINT "evaluaciones_plaza_id_plazas_id_fk" FOREIGN KEY ("plaza_id") REFERENCES "public"."plazas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notas_internas" ADD CONSTRAINT "notas_internas_plaza_id_plazas_id_fk" FOREIGN KEY ("plaza_id") REFERENCES "public"."plazas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notas_internas" ADD CONSTRAINT "notas_internas_postulacion_id_postulaciones_id_fk" FOREIGN KEY ("postulacion_id") REFERENCES "public"."postulaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notas_internas" ADD CONSTRAINT "notas_internas_autor_id_usuarios_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plaza_historial" ADD CONSTRAINT "plaza_historial_plaza_id_plazas_id_fk" FOREIGN KEY ("plaza_id") REFERENCES "public"."plazas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plaza_historial" ADD CONSTRAINT "plaza_historial_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plaza_preguntas" ADD CONSTRAINT "plaza_preguntas_plaza_id_plazas_id_fk" FOREIGN KEY ("plaza_id") REFERENCES "public"."plazas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plazas" ADD CONSTRAINT "plazas_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plazas" ADD CONSTRAINT "plazas_puesto_id_puestos_id_fk" FOREIGN KEY ("puesto_id") REFERENCES "public"."puestos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plazas" ADD CONSTRAINT "plazas_solicitante_id_usuarios_id_fk" FOREIGN KEY ("solicitante_id") REFERENCES "public"."usuarios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "postulaciones" ADD CONSTRAINT "postulaciones_plaza_id_plazas_id_fk" FOREIGN KEY ("plaza_id") REFERENCES "public"."plazas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "postulaciones" ADD CONSTRAINT "postulaciones_candidato_id_candidatos_id_fk" FOREIGN KEY ("candidato_id") REFERENCES "public"."candidatos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "postulaciones" ADD CONSTRAINT "postulaciones_cv_archivo_id_archivos_id_fk" FOREIGN KEY ("cv_archivo_id") REFERENCES "public"."archivos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "puestos" ADD CONSTRAINT "puestos_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respuestas" ADD CONSTRAINT "respuestas_postulacion_id_postulaciones_id_fk" FOREIGN KEY ("postulacion_id") REFERENCES "public"."postulaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respuestas" ADD CONSTRAINT "respuestas_pregunta_base_id_preguntas_base_id_fk" FOREIGN KEY ("pregunta_base_id") REFERENCES "public"."preguntas_base"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respuestas" ADD CONSTRAINT "respuestas_plaza_pregunta_id_plaza_preguntas_id_fk" FOREIGN KEY ("plaza_pregunta_id") REFERENCES "public"."plaza_preguntas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "respuestas" ADD CONSTRAINT "respuestas_archivo_id_archivos_id_fk" FOREIGN KEY ("archivo_id") REFERENCES "public"."archivos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tokens_api" ADD CONSTRAINT "tokens_api_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auditoria_entidad_idx" ON "auditoria" USING btree ("entidad","entidad_id");--> statement-breakpoint
CREATE INDEX "auditoria_usuario_idx" ON "auditoria" USING btree ("usuario_id","creado_en");--> statement-breakpoint
CREATE UNIQUE INDEX "candidatos_email_uq" ON "candidatos" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "consultas_postulacion_idx" ON "consultas" USING btree ("postulacion_id","estado");--> statement-breakpoint
CREATE INDEX "correo_eventos_correo_idx" ON "correo_eventos" USING btree ("correo_id");--> statement-breakpoint
CREATE INDEX "correos_postulacion_idx" ON "correos" USING btree ("postulacion_id");--> statement-breakpoint
CREATE INDEX "correos_plaza_idx" ON "correos" USING btree ("plaza_id");--> statement-breakpoint
CREATE UNIQUE INDEX "eval_asig_postulacion_eval_uq" ON "evaluacion_asignaciones" USING btree ("postulacion_id","evaluacion_id");--> statement-breakpoint
CREATE INDEX "evaluacion_preguntas_eval_idx" ON "evaluacion_preguntas" USING btree ("evaluacion_id","orden");--> statement-breakpoint
CREATE UNIQUE INDEX "eval_resp_asig_pregunta_uq" ON "evaluacion_respuestas" USING btree ("asignacion_id","pregunta_id");--> statement-breakpoint
CREATE INDEX "evaluaciones_plaza_idx" ON "evaluaciones" USING btree ("plaza_id");--> statement-breakpoint
CREATE INDEX "notas_internas_plaza_idx" ON "notas_internas" USING btree ("plaza_id","postulacion_id");--> statement-breakpoint
CREATE INDEX "plaza_historial_plaza_idx" ON "plaza_historial" USING btree ("plaza_id","creado_en");--> statement-breakpoint
CREATE INDEX "plaza_preguntas_plaza_idx" ON "plaza_preguntas" USING btree ("plaza_id","orden");--> statement-breakpoint
CREATE INDEX "plazas_solicitante_idx" ON "plazas" USING btree ("solicitante_id");--> statement-breakpoint
CREATE INDEX "plazas_area_estado_idx" ON "plazas" USING btree ("area_id","estado");--> statement-breakpoint
CREATE UNIQUE INDEX "postulaciones_plaza_candidato_uq" ON "postulaciones" USING btree ("plaza_id","candidato_id");--> statement-breakpoint
CREATE INDEX "postulaciones_plaza_etapa_idx" ON "postulaciones" USING btree ("plaza_id","etapa");--> statement-breakpoint
CREATE UNIQUE INDEX "puestos_area_nombre_uq" ON "puestos" USING btree ("area_id","nombre");--> statement-breakpoint
CREATE INDEX "respuestas_postulacion_idx" ON "respuestas" USING btree ("postulacion_id");--> statement-breakpoint
CREATE UNIQUE INDEX "respuestas_base_uq" ON "respuestas" USING btree ("postulacion_id","pregunta_base_id");--> statement-breakpoint
CREATE UNIQUE INDEX "respuestas_plaza_uq" ON "respuestas" USING btree ("postulacion_id","plaza_pregunta_id");--> statement-breakpoint
CREATE INDEX "tokens_api_usuario_idx" ON "tokens_api" USING btree ("usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_email_uq" ON "usuarios" USING btree (lower("email"));