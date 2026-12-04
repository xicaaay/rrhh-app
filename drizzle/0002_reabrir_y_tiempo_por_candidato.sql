ALTER TABLE "evaluacion_asignaciones" ADD COLUMN "tiempo_limite_minutos" integer;--> statement-breakpoint
ALTER TABLE "evaluacion_asignaciones" ADD COLUMN "reabierta_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "evaluacion_asignaciones" ADD COLUMN "veces_reabierta" integer DEFAULT 0 NOT NULL;