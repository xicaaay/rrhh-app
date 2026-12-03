CREATE TABLE "sesiones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"ip" varchar(64),
	"user_agent" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sesiones_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "plazas" ADD COLUMN "revisada_por_id" uuid;--> statement-breakpoint
ALTER TABLE "plazas" ADD COLUMN "revisada_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "plazas" ADD COLUMN "motivo_revision" text;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "password_hash" varchar(255);--> statement-breakpoint
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sesiones_usuario_idx" ON "sesiones" USING btree ("usuario_id");--> statement-breakpoint
ALTER TABLE "plazas" ADD CONSTRAINT "plazas_revisada_por_id_usuarios_id_fk" FOREIGN KEY ("revisada_por_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;