import "server-only";
import { randomBytes } from "node:crypto";
import { and, desc, eq, ilike, ne, or, sql } from "drizzle-orm";
import {
  cloneFormDefinitionForDuplicate,
  createEmptyFormDefinition,
  InvalidFormDefinitionError,
  migrateFormDefinition,
  type FormDefinition,
} from "@/lib/form-definition";
import { db } from "@/server/db/client";
import {
  forms,
  workspaces,
  workspaceMembers,
  type FormStatus,
  type WorkspaceRole,
} from "@/server/db/schema";
import { canManageForm, type FormCapability } from "./forms-policy";
import type {
  CreateFormInput,
  ListFormsInput,
  UpdateFormInput,
} from "./forms.schemas";

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Executor = typeof db | DbTransaction;
const PAGE_SIZE = 20;

const formMetadataColumns = {
  id: forms.id,
  workspaceId: forms.workspaceId,
  title: forms.title,
  description: forms.description,
  slug: forms.slug,
  status: forms.status,
  createdBy: forms.createdBy,
  createdAt: forms.createdAt,
  updatedAt: forms.updatedAt,
  publishedAt: forms.publishedAt,
} as const;

export type FormErrorCode =
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "INVALID_INPUT"
  | "SLUG_TAKEN"
  | "INVALID_TRANSITION"
  | "CONFIRMATION_REQUIRED"
  | "CONFLICT"
  | "INVALID_DEFINITION";

export class FormError extends Error {
  constructor(
    readonly code: FormErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "FormError";
  }
}

async function authorize(
  executor: Executor,
  userId: string,
  workspaceId: string,
  capability: FormCapability,
): Promise<WorkspaceRole> {
  const [membership] = await executor
    .select({ role: workspaceMembers.role })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, userId),
      ),
    )
    .limit(1);
  if (!membership) throw new FormError("NOT_FOUND", "Workspace was not found.");
  if (!canManageForm(membership.role, capability)) {
    throw new FormError(
      "FORBIDDEN",
      "You do not have permission to perform this form action.",
    );
  }
  return membership.role;
}

async function lockWorkspace(transaction: DbTransaction, workspaceId: string) {
  const [workspace] = await transaction
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.id, workspaceId))
    .for("update")
    .limit(1);
  if (!workspace) throw new FormError("NOT_FOUND", "Workspace was not found.");
}

function parseStoredFormDefinition(value: unknown): FormDefinition {
  try {
    return migrateFormDefinition(value);
  } catch (error) {
    if (error instanceof InvalidFormDefinitionError) {
      throw new FormError(
        "INVALID_DEFINITION",
        "This form's structure could not be loaded.",
      );
    }
    throw error;
  }
}

function slugify(title: string) {
  return (
    title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 64)
      .replace(/-+$/g, "") || "form"
  );
}

function uniqueSlug(base: string) {
  return `${base}-${randomBytes(8).toString("hex")}`;
}

function isSlugConflict(error: unknown): boolean {
  const seen = new Set<unknown>();
  let candidate = error;
  while (candidate && typeof candidate === "object" && !seen.has(candidate)) {
    seen.add(candidate);
    const databaseError = candidate as {
      code?: unknown;
      constraint?: unknown;
      cause?: unknown;
    };
    if (
      databaseError.code === "23505" &&
      databaseError.constraint === "forms_slug_unique"
    ) {
      return true;
    }
    candidate = databaseError.cause;
  }
  return false;
}

function handleMutationError(error: unknown): never {
  if (isSlugConflict(error))
    throw new FormError("SLUG_TAKEN", "That form slug is already in use.");
  throw error;
}

async function retryGeneratedSlug<T>(
  operation: () => Promise<T>,
  shouldRetry: boolean,
): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      if (!isSlugConflict(error)) throw error;
      if (!shouldRetry || attempt === 2) handleMutationError(error);
    }
  }
  throw new Error("Generated slug retries were exhausted.");
}

function searchPattern(query: string) {
  const escaped = query.replace(/[\\%_]/g, "\\$&");
  return `%${escaped}%`;
}

export async function listForms(
  userId: string,
  workspaceId: string,
  input: ListFormsInput,
) {
  await authorize(db, userId, workspaceId, "list");
  const filters = [eq(forms.workspaceId, workspaceId)];
  if (input.status === "active") filters.push(ne(forms.status, "ARCHIVED"));
  if (input.status === "archived") filters.push(eq(forms.status, "ARCHIVED"));
  if (input.query) {
    const pattern = searchPattern(input.query);
    filters.push(
      or(ilike(forms.title, pattern), ilike(forms.description, pattern))!,
    );
  }
  const where = and(...filters);
  const [rows, [count]] = await Promise.all([
    db
      .select(formMetadataColumns)
      .from(forms)
      .where(where)
      .orderBy(desc(forms.updatedAt), desc(forms.id))
      .limit(PAGE_SIZE)
      .offset((input.page - 1) * PAGE_SIZE),
    db
      .select({ value: sql<number>`count(*)::int` })
      .from(forms)
      .where(where),
  ]);
  return {
    forms: rows,
    total: count?.value ?? 0,
    page: input.page,
    pageSize: PAGE_SIZE,
  };
}

export async function getForm(
  userId: string,
  workspaceId: string,
  formId: string,
) {
  await authorize(db, userId, workspaceId, "view");
  const [form] = await db
    .select(formMetadataColumns)
    .from(forms)
    .where(and(eq(forms.id, formId), eq(forms.workspaceId, workspaceId)))
    .limit(1);
  if (!form) throw new FormError("NOT_FOUND", "Form was not found.");
  return form;
}

export async function getFormDefinition(
  userId: string,
  workspaceId: string,
  formId: string,
): Promise<{
  definition: FormDefinition;
  revision: number;
  status: FormStatus;
}> {
  await authorize(db, userId, workspaceId, "view");
  const [form] = await db
    .select({
      definition: forms.draftDefinition,
      revision: forms.definitionRevision,
      status: forms.status,
    })
    .from(forms)
    .where(and(eq(forms.id, formId), eq(forms.workspaceId, workspaceId)))
    .limit(1);
  if (!form) throw new FormError("NOT_FOUND", "Form was not found.");
  return {
    definition: parseStoredFormDefinition(form.definition),
    revision: form.revision,
    status: form.status,
  };
}

export async function saveFormDefinition(
  userId: string,
  workspaceId: string,
  formId: string,
  input: { definition: unknown; expectedRevision: number },
): Promise<{
  definition: FormDefinition;
  revision: number;
}> {
  if (
    !Number.isSafeInteger(input.expectedRevision) ||
    input.expectedRevision < 0
  ) {
    throw new FormError(
      "INVALID_INPUT",
      "The expected definition revision must be a non-negative integer.",
    );
  }

  let definition: FormDefinition;
  try {
    definition = migrateFormDefinition(input.definition);
  } catch (error) {
    if (error instanceof InvalidFormDefinitionError) {
      throw new FormError(
        "INVALID_DEFINITION",
        "The form definition is invalid.",
      );
    }
    throw error;
  }

  return db.transaction(async (tx) => {
    await lockWorkspace(tx, workspaceId);
    await authorize(tx, userId, workspaceId, "update");
    const [form] = await tx
      .select({
        revision: forms.definitionRevision,
        status: forms.status,
      })
      .from(forms)
      .where(and(eq(forms.id, formId), eq(forms.workspaceId, workspaceId)))
      .limit(1);
    if (!form) throw new FormError("NOT_FOUND", "Form was not found.");
    if (form.status === "PUBLISHED" || form.status === "CLOSED")
      throw new FormError(
        "INVALID_TRANSITION",
        "Published forms cannot be edited in this milestone.",
      );
    if (form.revision !== input.expectedRevision)
      throw new FormError(
        "CONFLICT",
        "The form definition changed since it was loaded.",
      );

    const [updated] = await tx
      .update(forms)
      .set({
        draftDefinition: definition,
        definitionRevision: sql`${forms.definitionRevision} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(forms.id, formId),
          eq(forms.workspaceId, workspaceId),
          eq(forms.definitionRevision, input.expectedRevision),
        ),
      )
      .returning({ revision: forms.definitionRevision });
    if (!updated)
      throw new FormError(
        "CONFLICT",
        "The form definition changed since it was loaded.",
      );

    return { definition, revision: updated.revision };
  });
}

export async function createForm(
  userId: string,
  workspaceId: string,
  input: CreateFormInput,
) {
  return retryGeneratedSlug(
    () =>
      db.transaction(async (tx) => {
        await lockWorkspace(tx, workspaceId);
        await authorize(tx, userId, workspaceId, "create");
        const slug = input.slug || uniqueSlug(slugify(input.title));
        const [form] = await tx
          .insert(forms)
          .values({
            workspaceId,
            createdBy: userId,
            title: input.title,
            description: input.description,
            slug,
            draftDefinition: createEmptyFormDefinition(),
            definitionRevision: 0,
          })
          .returning();
        return form!;
      }),
    input.slug.length === 0,
  ).catch((error: unknown) => handleMutationError(error));
}

export async function updateForm(
  userId: string,
  workspaceId: string,
  formId: string,
  input: UpdateFormInput,
) {
  try {
    return await db.transaction(async (tx) => {
      await lockWorkspace(tx, workspaceId);
      await authorize(tx, userId, workspaceId, "update");
      const [form] = await tx
        .select({ status: forms.status })
        .from(forms)
        .where(and(eq(forms.id, formId), eq(forms.workspaceId, workspaceId)))
        .limit(1);
      if (!form) throw new FormError("NOT_FOUND", "Form was not found.");
      if (form.status === "PUBLISHED" || form.status === "CLOSED")
        throw new FormError(
          "INVALID_TRANSITION",
          "Published forms cannot be edited in this milestone.",
        );
      const [updated] = await tx
        .update(forms)
        .set({ ...input, updatedAt: new Date() })
        .where(and(eq(forms.id, formId), eq(forms.workspaceId, workspaceId)))
        .returning();
      return updated!;
    });
  } catch (error) {
    handleMutationError(error);
  }
}

export async function duplicateForm(
  userId: string,
  workspaceId: string,
  formId: string,
) {
  return retryGeneratedSlug(
    () =>
      db.transaction(async (tx) => {
        await lockWorkspace(tx, workspaceId);
        await authorize(tx, userId, workspaceId, "duplicate");
        const [source] = await tx
          .select({
            title: forms.title,
            description: forms.description,
            definition: forms.draftDefinition,
          })
          .from(forms)
          .where(and(eq(forms.id, formId), eq(forms.workspaceId, workspaceId)))
          .limit(1);
        if (!source) throw new FormError("NOT_FOUND", "Form was not found.");
        const definition = cloneFormDefinitionForDuplicate(
          parseStoredFormDefinition(source.definition),
        );
        const [copy] = await tx
          .insert(forms)
          .values({
            workspaceId,
            createdBy: userId,
            title: `${source.title} copy`.slice(0, 120),
            description: source.description,
            slug: uniqueSlug(`${slugify(source.title)}-copy`.slice(0, 64)),
            status: "DRAFT",
            draftDefinition: definition,
            definitionRevision: 0,
          })
          .returning();
        return copy!;
      }),
    true,
  );
}

async function transitionForm(
  userId: string,
  workspaceId: string,
  formId: string,
  action: "archive" | "restore",
) {
  return db.transaction(async (tx) => {
    await lockWorkspace(tx, workspaceId);
    await authorize(tx, userId, workspaceId, action);
    const [form] = await tx
      .select({ status: forms.status })
      .from(forms)
      .where(and(eq(forms.id, formId), eq(forms.workspaceId, workspaceId)))
      .limit(1);
    if (!form) throw new FormError("NOT_FOUND", "Form was not found.");
    const expected: FormStatus = action === "archive" ? "DRAFT" : "ARCHIVED";
    if (form.status !== expected)
      throw new FormError(
        "INVALID_TRANSITION",
        `Only ${expected.toLowerCase()} forms can be ${action}d.`,
      );
    const [updated] = await tx
      .update(forms)
      .set({
        status: action === "archive" ? "ARCHIVED" : "DRAFT",
        updatedAt: new Date(),
      })
      .where(and(eq(forms.id, formId), eq(forms.workspaceId, workspaceId)))
      .returning();
    return updated!;
  });
}

export const archiveForm = (
  userId: string,
  workspaceId: string,
  formId: string,
) => transitionForm(userId, workspaceId, formId, "archive");
export const restoreForm = (
  userId: string,
  workspaceId: string,
  formId: string,
) => transitionForm(userId, workspaceId, formId, "restore");

export async function deleteForm(
  userId: string,
  workspaceId: string,
  formId: string,
  confirmation: string,
) {
  if (confirmation !== "DELETE")
    throw new FormError(
      "CONFIRMATION_REQUIRED",
      "Type DELETE to permanently remove this form.",
    );
  return db.transaction(async (tx) => {
    await lockWorkspace(tx, workspaceId);
    await authorize(tx, userId, workspaceId, "delete");
    const [form] = await tx
      .select({ status: forms.status })
      .from(forms)
      .where(and(eq(forms.id, formId), eq(forms.workspaceId, workspaceId)))
      .limit(1);
    if (!form) throw new FormError("NOT_FOUND", "Form was not found.");
    if (form.status === "PUBLISHED" || form.status === "CLOSED")
      throw new FormError(
        "INVALID_TRANSITION",
        "Published forms cannot be deleted in this milestone.",
      );
    await tx
      .delete(forms)
      .where(and(eq(forms.id, formId), eq(forms.workspaceId, workspaceId)));
  });
}
