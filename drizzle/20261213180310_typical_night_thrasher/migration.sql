CREATE TABLE "form_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"form_id" uuid NOT NULL,
	"version_number" integer NOT NULL,
	"definition" jsonb NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "form_versions_number_positive_check" CHECK ("version_number" >= 1)
);
--> statement-breakpoint
ALTER TABLE "forms" ADD COLUMN "published_version_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "form_versions_form_number_unique" ON "form_versions" ("form_id","version_number");--> statement-breakpoint
CREATE INDEX "form_versions_form_idx" ON "form_versions" ("form_id");--> statement-breakpoint
ALTER TABLE "form_versions" ADD CONSTRAINT "form_versions_form_id_forms_id_fkey" FOREIGN KEY ("form_id") REFERENCES "forms"("id") ON DELETE CASCADE;