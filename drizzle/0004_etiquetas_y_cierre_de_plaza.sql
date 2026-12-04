ALTER TYPE "public"."tipo_correo" ADD VALUE 'cierre_plaza' BEFORE 'otro';--> statement-breakpoint
ALTER TABLE "plazas" ADD COLUMN "etiquetas" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "plazas" ADD COLUMN "mensaje_cierre" text;