import {
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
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
  ],
);

export type Form = typeof forms.$inferSelect;
export type NewForm = typeof forms.$inferInsert;
export type FormStatus = (typeof formStatus.enumValues)[number];
