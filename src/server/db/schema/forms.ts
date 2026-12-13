import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  CANONICAL_EMPTY_DEFINITION,
  type FormDefinition,
} from "@/lib/form-definition";
import { user } from "./users";
import { workspaces } from "./workspaces";

export const formStatus = pgEnum("form_status", [
  "DRAFT",
  "PUBLISHED",
  "CLOSED",
  "ARCHIVED",
]);

export const forms = pgTable(
  "forms",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description"),
    slug: text("slug").notNull(),
    status: formStatus("status").notNull().default("DRAFT"),
    draftDefinition: jsonb("draft_definition")
      .$type<FormDefinition>()
      .notNull()
      .default(CANONICAL_EMPTY_DEFINITION),
    definitionRevision: integer("definition_revision").notNull().default(0),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    // Plain UUID (no FK): the forms <-> form_versions cycle breaks
    // Drizzle's insert typing in this version, and the public loader
    // inner-joins on this id, so a dangling value simply yields no form.
    publishedVersionId: uuid("published_version_id"),
  },
  (table) => [
    uniqueIndex("forms_slug_unique").on(table.slug),
    index("forms_workspace_status_updated_at_idx").on(
      table.workspaceId,
      table.status,
      table.updatedAt,
      table.id,
    ),
    index("forms_workspace_updated_at_idx").on(
      table.workspaceId,
      table.updatedAt,
      table.id,
    ),
    check(
      "forms_definition_revision_nonnegative_check",
      sql`${table.definitionRevision} >= 0`,
    ),
  ],
);

export type Form = typeof forms.$inferSelect;
export type NewForm = typeof forms.$inferInsert;
export type FormStatus = (typeof formStatus.enumValues)[number];

/**
 * Immutable snapshot of a form definition captured at publish time.
 * MVP-13 introduces the schema + loader boundary; the publish flow that
 * creates rows arrives in MVP-16. Application code must never update or
 * delete snapshot rows.
 */
export const formVersions = pgTable(
  "form_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    formId: uuid("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    definition: jsonb("definition").$type<FormDefinition>().notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("form_versions_form_number_unique").on(
      table.formId,
      table.versionNumber,
    ),
    index("form_versions_form_idx").on(table.formId),
    check(
      "form_versions_number_positive_check",
      sql`${table.versionNumber} >= 1`,
    ),
  ],
);

export type FormVersion = typeof formVersions.$inferSelect;
export type NewFormVersion = typeof formVersions.$inferInsert;
