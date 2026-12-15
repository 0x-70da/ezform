import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import {
  createEmptyFormDefinition,
  createQuestion,
  formDefinitionSchema,
  migrateFormDefinition,
} from "@/lib/form-definition";
import { db, pool } from "@/server/db/client";
import {
  forms,
  formVersions,
  user,
  workspaceMembers,
  workspaces,
  type WorkspaceRole,
} from "@/server/db/schema";
import {
  archiveForm,
  closeForm,
  createForm,
  deleteForm,
  duplicateForm,
  getFormDefinition,
  getFormPublishState,
  publishForm,
  reopenForm,
  restoreForm,
  saveFormDefinition,
  type FormErrorCode,
} from "./forms.service";
import { getPublishedFormBySlug } from "./public-forms.service";

const describeDatabase =
  process.env.RUN_DB_INTEGRATION_TESTS === "1" ? describe : describe.skip;

async function expectFormError(
  operation: Promise<unknown>,
  code: FormErrorCode,
) {
  await expect(operation).rejects.toMatchObject({
    name: "FormError",
    code,
  });
}

describeDatabase("forms definition persistence", () => {
  const suffix = randomUUID().slice(0, 8);
  const ownerId = `db-owner-${suffix}`;
  const adminId = `db-admin-${suffix}`;
  const editorId = `db-editor-${suffix}`;
  const viewerId = `db-viewer-${suffix}`;
  const outsiderId = `db-outsider-${suffix}`;
  let workspaceId: string;
  let otherWorkspaceId: string;

  function formInput(title: string) {
    return {
      title,
      description: null,
      slug: `form-${randomUUID()}`,
    };
  }

  async function createMember(role: WorkspaceRole, userId: string) {
    await db.insert(workspaceMembers).values({
      workspaceId,
      userId,
      role,
    });
  }

  async function createFormFor(
    userId: string,
    workspace = workspaceId,
    title = "Integration form",
  ) {
    return createForm(userId, workspace, formInput(title));
  }

  beforeAll(async () => {
    await db.insert(user).values(
      [
        [ownerId, "DB Owner"],
        [adminId, "DB Admin"],
        [editorId, "DB Editor"],
        [viewerId, "DB Viewer"],
        [outsiderId, "DB Outsider"],
      ].map(([id, name]) => ({
        id: id!,
        name: name!,
        email: `${id}@example.test`,
        emailVerified: true,
      })),
    );

    const [workspace] = await db
      .insert(workspaces)
      .values({
        name: `DB Workspace ${suffix}`,
        slug: `db-workspace-${suffix}`,
        ownerId,
      })
      .returning({ id: workspaces.id });
    workspaceId = workspace!.id;

    const [otherWorkspace] = await db
      .insert(workspaces)
      .values({
        name: `DB Other ${suffix}`,
        slug: `db-other-${suffix}`,
        ownerId,
      })
      .returning({ id: workspaces.id });
    otherWorkspaceId = otherWorkspace!.id;

    await createMember("OWNER", ownerId);
    await createMember("ADMIN", adminId);
    await createMember("EDITOR", editorId);
    await createMember("VIEWER", viewerId);
    await db.insert(workspaceMembers).values({
      workspaceId: otherWorkspaceId,
      userId: ownerId,
      role: "OWNER",
    });
  });

  afterAll(async () => {
    if (workspaceId) {
      await db.delete(forms).where(eq(forms.workspaceId, workspaceId));
    }
    if (otherWorkspaceId) {
      await db.delete(forms).where(eq(forms.workspaceId, otherWorkspaceId));
    }
    if (workspaceId)
      await db.delete(workspaces).where(eq(workspaces.id, workspaceId));
    if (otherWorkspaceId)
      await db.delete(workspaces).where(eq(workspaces.id, otherWorkspaceId));
    await db
      .delete(user)
      .where(
        sql`${user.id} in (${ownerId}, ${adminId}, ${editorId}, ${viewerId}, ${outsiderId})`,
      );
    await pool.end();
  });

  it("adds the definition columns and a valid canonical database default", async () => {
    const [row] = await db
      .insert(forms)
      .values({
        workspaceId,
        createdBy: ownerId,
        title: "Default definition",
        slug: `default-${suffix}`,
      })
      .returning({
        id: forms.id,
        definition: forms.draftDefinition,
        revision: forms.definitionRevision,
      });
    expect(row?.definition).toEqual(createEmptyFormDefinition());
    expect(row?.revision).toBe(0);

    await expect(
      db.insert(forms).values({
        workspaceId,
        createdBy: ownerId,
        title: "Negative revision",
        slug: `negative-${suffix}`,
        definitionRevision: -1,
      }),
    ).rejects.toThrow();

    await db.delete(forms).where(eq(forms.id, row!.id));

    const existingForms = await db
      .select({
        definition: forms.draftDefinition,
        revision: forms.definitionRevision,
      })
      .from(forms);
    // Rows stored before the v2 theme contract still hold v1 JSON; every
    // stored definition must at least migrate to the current schema, which
    // is the same path the service read boundary uses.
    expect(
      existingForms.every((existing) => {
        if (existing.revision < 0) return false;
        try {
          migrateFormDefinition(existing.definition);
          return true;
        } catch {
          return false;
        }
      }),
    ).toBe(true);
  });

  it("seeds new forms with the canonical definition and revision zero", async () => {
    const form = await createFormFor(ownerId, workspaceId, "New seed");
    const result = await getFormDefinition(ownerId, workspaceId, form.id);
    expect(result.definition).toEqual(createEmptyFormDefinition());
    expect(result.revision).toBe(0);
    expect(result.status).toBe("DRAFT");
  });

  it("reads a stored definition and fails safely on corrupt data", async () => {
    const form = await createFormFor(ownerId, workspaceId, "Corrupt read");
    const definition = createEmptyFormDefinition();
    definition.questions = [
      { ...createQuestion("SHORT_TEXT"), title: "Your name", required: true },
    ];
    const saved = await saveFormDefinition(ownerId, workspaceId, form.id, {
      definition,
      expectedRevision: 0,
    });
    expect(saved.revision).toBe(1);
    expect(
      await getFormDefinition(ownerId, workspaceId, form.id),
    ).toMatchObject({ definition, revision: 1 });

    await db.execute(
      sql`update "forms" set "draft_definition" = '{"schemaVersion":2}'::jsonb where "id" = ${form.id}`,
    );
    await expectFormError(
      getFormDefinition(ownerId, workspaceId, form.id),
      "INVALID_DEFINITION",
    );
    const [stored] = await db
      .select({ definition: forms.draftDefinition })
      .from(forms)
      .where(eq(forms.id, form.id));
    expect(stored?.definition).toEqual({ schemaVersion: 2 });
  });

  it("saves atomically with revision checks and a refreshed timestamp", async () => {
    const form = await createFormFor(ownerId, workspaceId, "Save revision");
    const oldUpdatedAt = new Date(Date.now() - 60_000);
    await db
      .update(forms)
      .set({ updatedAt: oldUpdatedAt })
      .where(eq(forms.id, form.id));

    const definition = formDefinitionSchema.parse({
      ...createEmptyFormDefinition(),
      questions: [
        { ...createQuestion("EMAIL"), title: "Email", required: true },
      ],
    });
    const saved = await saveFormDefinition(editorId, workspaceId, form.id, {
      definition,
      expectedRevision: 0,
    });
    expect(saved).toEqual({ definition, revision: 1 });

    const [stored] = await db
      .select({
        definition: forms.draftDefinition,
        revision: forms.definitionRevision,
        updatedAt: forms.updatedAt,
      })
      .from(forms)
      .where(eq(forms.id, form.id));
    expect(stored?.definition).toEqual(definition);
    expect(stored?.revision).toBe(1);
    expect(stored!.updatedAt.getTime()).toBeGreaterThan(oldUpdatedAt.getTime());

    const stale = formDefinitionSchema.parse({
      ...definition,
      thankYouScreen: { title: "Changed", description: "Should not persist" },
    });
    await expectFormError(
      saveFormDefinition(adminId, workspaceId, form.id, {
        definition: stale,
        expectedRevision: 0,
      }),
      "CONFLICT",
    );

    const [unchanged] = await db
      .select({
        definition: forms.draftDefinition,
        revision: forms.definitionRevision,
        updatedAt: forms.updatedAt,
      })
      .from(forms)
      .where(eq(forms.id, form.id));
    expect(unchanged?.definition).toEqual(definition);
    expect(unchanged?.revision).toBe(1);
    expect(unchanged?.updatedAt.getTime()).toBe(stored!.updatedAt.getTime());
  });

  it("allows only one concurrent save for a given revision", async () => {
    const form = await createFormFor(ownerId, workspaceId, "Concurrent save");
    const first = createEmptyFormDefinition();
    first.thankYouScreen.title = "First writer";
    const second = createEmptyFormDefinition();
    second.thankYouScreen.title = "Second writer";

    const results = await Promise.allSettled([
      saveFormDefinition(editorId, workspaceId, form.id, {
        definition: first,
        expectedRevision: 0,
      }),
      saveFormDefinition(adminId, workspaceId, form.id, {
        definition: second,
        expectedRevision: 0,
      }),
    ]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected).toMatchObject({
      status: "rejected",
      reason: { code: "CONFLICT" },
    });

    const [stored] = await db
      .select({
        definition: forms.draftDefinition,
        revision: forms.definitionRevision,
      })
      .from(forms)
      .where(eq(forms.id, form.id));
    expect(stored?.revision).toBe(1);
    expect([first, second]).toContainEqual(stored?.definition);
  });

  it("rejects invalid input without writing", async () => {
    const form = await createFormFor(ownerId, workspaceId, "Invalid save");
    await expectFormError(
      saveFormDefinition(ownerId, workspaceId, form.id, {
        definition: { ...createEmptyFormDefinition(), extra: true },
        expectedRevision: 0,
      }),
      "INVALID_DEFINITION",
    );
    await expectFormError(
      saveFormDefinition(ownerId, workspaceId, form.id, {
        definition: createEmptyFormDefinition(),
        expectedRevision: -1,
      }),
      "INVALID_INPUT",
    );
    const [stored] = await db
      .select({
        definition: forms.draftDefinition,
        revision: forms.definitionRevision,
      })
      .from(forms)
      .where(eq(forms.id, form.id));
    expect(stored?.definition).toEqual(createEmptyFormDefinition());
    expect(stored?.revision).toBe(0);
  });

  it("authorizes save by role and workspace", async () => {
    const form = await createFormFor(ownerId, workspaceId, "Role matrix");
    const definition = createEmptyFormDefinition();
    expect(
      await getFormDefinition(viewerId, workspaceId, form.id),
    ).toMatchObject({
      definition,
      revision: 0,
      status: "DRAFT",
    });

    await expectFormError(
      saveFormDefinition(viewerId, workspaceId, form.id, {
        definition,
        expectedRevision: 0,
      }),
      "FORBIDDEN",
    );
    await expectFormError(
      saveFormDefinition(outsiderId, workspaceId, form.id, {
        definition,
        expectedRevision: 0,
      }),
      "NOT_FOUND",
    );

    const otherForm = await createFormFor(
      ownerId,
      otherWorkspaceId,
      "Cross workspace",
    );
    await expectFormError(
      getFormDefinition(ownerId, workspaceId, otherForm.id),
      "NOT_FOUND",
    );
    await expectFormError(
      saveFormDefinition(ownerId, workspaceId, otherForm.id, {
        definition,
        expectedRevision: 0,
      }),
      "NOT_FOUND",
    );

    for (const userId of [ownerId, adminId, editorId]) {
      const target = await createFormFor(
        ownerId,
        workspaceId,
        `Role ${userId}`,
      );
      const result = await saveFormDefinition(userId, workspaceId, target.id, {
        definition,
        expectedRevision: 0,
      });
      expect(result.revision).toBe(1);
    }
  });

  it("allows drafts to be edited in archived, published, and closed statuses", async () => {
    const archived = await createFormFor(ownerId, workspaceId, "Archived edit");
    await archiveForm(ownerId, workspaceId, archived.id);
    const saved = await saveFormDefinition(editorId, workspaceId, archived.id, {
      definition: createEmptyFormDefinition(),
      expectedRevision: 0,
    });
    expect(saved.revision).toBe(1);

    // MVP-16: published/closed drafts stay editable; only snapshots are live.
    const published = await createFormFor(ownerId, workspaceId, "Published");
    await db
      .update(forms)
      .set({ status: "PUBLISHED" })
      .where(eq(forms.id, published.id));
    const publishedSave = await saveFormDefinition(
      ownerId,
      workspaceId,
      published.id,
      { definition: createEmptyFormDefinition(), expectedRevision: 0 },
    );
    expect(publishedSave.revision).toBe(1);

    const closed = await createFormFor(ownerId, workspaceId, "Closed");
    await db
      .update(forms)
      .set({ status: "CLOSED" })
      .where(eq(forms.id, closed.id));
    const closedSave = await saveFormDefinition(
      ownerId,
      workspaceId,
      closed.id,
      { definition: createEmptyFormDefinition(), expectedRevision: 0 },
    );
    expect(closedSave.revision).toBe(1);
  });

  it("duplicates the definition with fresh IDs and leaves the source unchanged", async () => {
    const source = await createFormFor(
      ownerId,
      workspaceId,
      "Duplicate source",
    );
    const definition = formDefinitionSchema.parse({
      ...createEmptyFormDefinition(),
      questions: [
        { ...createQuestion("SHORT_TEXT"), title: "First", required: true },
        { ...createQuestion("MULTIPLE_CHOICE"), title: "Second" },
      ],
    });
    await saveFormDefinition(ownerId, workspaceId, source.id, {
      definition,
      expectedRevision: 0,
    });

    const copy = await duplicateForm(editorId, workspaceId, source.id);
    const sourceResult = await getFormDefinition(
      ownerId,
      workspaceId,
      source.id,
    );
    const copyResult = await getFormDefinition(ownerId, workspaceId, copy.id);

    expect(sourceResult.revision).toBe(1);
    expect(copyResult.revision).toBe(0);
    expect(
      copyResult.definition.questions.map((question) => question.title),
    ).toEqual(["First", "Second"]);
    expect(
      copyResult.definition.questions.map((question) => question.type),
    ).toEqual(["SHORT_TEXT", "MULTIPLE_CHOICE"]);
    expect(copyResult.definition.questions[0]!.id).not.toBe(
      sourceResult.definition.questions[0]!.id,
    );
    expect(copyResult.definition.questions[1]!.id).not.toBe(
      sourceResult.definition.questions[1]!.id,
    );

    const sourceChoice = sourceResult.definition.questions[1];
    const copyChoice = copyResult.definition.questions[1];
    if (
      sourceChoice?.type !== "MULTIPLE_CHOICE" ||
      copyChoice?.type !== "MULTIPLE_CHOICE"
    )
      throw new Error("Expected multiple choice questions");
    expect(copyChoice.config.options.map((option) => option.id)).not.toEqual(
      sourceChoice.config.options.map((option) => option.id),
    );
  });

  it("fails duplicate safely when the source definition is corrupt", async () => {
    const source = await createFormFor(
      ownerId,
      workspaceId,
      "Corrupt duplicate",
    );
    await db.execute(
      sql`update "forms" set "draft_definition" = '{"schemaVersion":2}'::jsonb where "id" = ${source.id}`,
    );
    await expectFormError(
      duplicateForm(ownerId, workspaceId, source.id),
      "INVALID_DEFINITION",
    );
    const [stored] = await db
      .select({ id: forms.id })
      .from(forms)
      .where(
        and(
          eq(forms.workspaceId, workspaceId),
          eq(forms.title, "Corrupt duplicate copy"),
        ),
      );
    expect(stored).toBeUndefined();
  });

  async function createReadyForm(title = "Publishable form") {
    const form = await createFormFor(ownerId, workspaceId, title);
    const { definition, revision } = await getFormDefinition(
      ownerId,
      workspaceId,
      form.id,
    );
    await saveFormDefinition(ownerId, workspaceId, form.id, {
      definition: {
        ...definition,
        questions: [{ ...createQuestion("SHORT_TEXT"), title: "Name" }],
      },
      expectedRevision: revision,
    });
    return form;
  }

  it("publishes a v1 snapshot and serves it publicly", async () => {
    const form = await createReadyForm("Publish v1");
    const published = await publishForm(ownerId, workspaceId, form.id);
    expect(published.status).toBe("PUBLISHED");
    expect(published.publishedVersionId).not.toBeNull();
    expect(published.publishedAt).not.toBeNull();

    const loaded = await getPublishedFormBySlug(form.slug);
    expect(loaded?.versionNumber).toBe(1);
    expect(loaded?.definition.questions[0]?.title).toBe("Name");

    const state = await getFormPublishState(ownerId, workspaceId, form.id);
    expect(state).toMatchObject({
      status: "PUBLISHED",
      publishedVersionNumber: 1,
      hasUnpublishedChanges: false,
      readiness: { ready: true, issueCount: 0 },
    });
  });

  it("keeps snapshots immutable until republish creates v2", async () => {
    const form = await createReadyForm("Publish immutability");
    await publishForm(ownerId, workspaceId, form.id);

    const { definition, revision } = await getFormDefinition(
      ownerId,
      workspaceId,
      form.id,
    );
    await saveFormDefinition(ownerId, workspaceId, form.id, {
      definition: {
        ...definition,
        questions: definition.questions.map((q) => ({
          ...q,
          title: "Edited name",
        })),
      },
      expectedRevision: revision,
    });

    // Draft edits do not leak into the live snapshot.
    expect(
      (await getPublishedFormBySlug(form.slug))?.definition.questions[0]?.title,
    ).toBe("Name");
    const diverged = await getFormPublishState(ownerId, workspaceId, form.id);
    expect(diverged.hasUnpublishedChanges).toBe(true);

    await publishForm(ownerId, workspaceId, form.id);
    expect((await getPublishedFormBySlug(form.slug))?.versionNumber).toBe(2);
    expect(
      (await getPublishedFormBySlug(form.slug))?.definition.questions[0]?.title,
    ).toBe("Edited name");

    const versions = await db
      .select({
        versionNumber: formVersions.versionNumber,
        definition: formVersions.definition,
      })
      .from(formVersions)
      .where(eq(formVersions.formId, form.id))
      .orderBy(formVersions.versionNumber);
    expect(versions).toHaveLength(2);
    expect(versions[0]?.definition.questions[0]?.title).toBe("Name");
  });

  it("blocks publishing a not-ready form without creating a version", async () => {
    const form = await createFormFor(ownerId, workspaceId, "Not ready");
    await expectFormError(
      publishForm(ownerId, workspaceId, form.id),
      "NOT_READY",
    );
    const [versions] = await db
      .select({ value: sql<number>`count(*)::int` })
      .from(formVersions)
      .where(eq(formVersions.formId, form.id));
    const [stored] = await db
      .select({ status: forms.status })
      .from(forms)
      .where(eq(forms.id, form.id));
    expect(versions?.value).toBe(0);
    expect(stored?.status).toBe("DRAFT");
  });

  it("closes and reopens with the same snapshot, and publishes new versions from closed", async () => {
    const form = await createReadyForm("Close reopen");
    await publishForm(ownerId, workspaceId, form.id);

    const closed = await closeForm(ownerId, workspaceId, form.id);
    expect(closed.status).toBe("CLOSED");
    expect(await getPublishedFormBySlug(form.slug)).toBeNull();

    const reopened = await reopenForm(ownerId, workspaceId, form.id);
    expect(reopened.status).toBe("PUBLISHED");
    expect((await getPublishedFormBySlug(form.slug))?.versionNumber).toBe(1);

    await closeForm(ownerId, workspaceId, form.id);
    await publishForm(ownerId, workspaceId, form.id);
    expect((await getPublishedFormBySlug(form.slug))?.versionNumber).toBe(2);
  });

  it("archives published forms, blocks publish while archived, and restores offline", async () => {
    const form = await createReadyForm("Archive published");
    await publishForm(ownerId, workspaceId, form.id);

    const archived = await archiveForm(ownerId, workspaceId, form.id);
    expect(archived.status).toBe("ARCHIVED");
    expect(await getPublishedFormBySlug(form.slug)).toBeNull();
    await expectFormError(
      publishForm(ownerId, workspaceId, form.id),
      "INVALID_TRANSITION",
    );

    const restored = await restoreForm(ownerId, workspaceId, form.id);
    expect(restored.status).toBe("DRAFT");
    expect(await getPublishedFormBySlug(form.slug)).toBeNull();

    await publishForm(ownerId, workspaceId, form.id);
    expect((await getPublishedFormBySlug(form.slug))?.versionNumber).toBe(2);
  });

  it("enforces publish roles and workspace isolation", async () => {
    const form = await createReadyForm("Role gated publish");
    await expectFormError(
      publishForm(editorId, workspaceId, form.id),
      "FORBIDDEN",
    );
    await expectFormError(
      publishForm(outsiderId, workspaceId, form.id),
      "NOT_FOUND",
    );
    await publishForm(ownerId, workspaceId, form.id);
    await expectFormError(
      closeForm(viewerId, workspaceId, form.id),
      "FORBIDDEN",
    );
    await expectFormError(
      reopenForm(editorId, workspaceId, form.id),
      "FORBIDDEN",
    );
  });

  it("blocks deleting published forms until archived, then cascades versions", async () => {
    const form = await createReadyForm("Delete published");
    await publishForm(ownerId, workspaceId, form.id);
    await expectFormError(
      deleteForm(ownerId, workspaceId, form.id, "DELETE"),
      "INVALID_TRANSITION",
    );
    await archiveForm(ownerId, workspaceId, form.id);
    await deleteForm(ownerId, workspaceId, form.id, "DELETE");
    const versions = await db
      .select({ id: formVersions.id })
      .from(formVersions)
      .where(eq(formVersions.formId, form.id));
    expect(versions).toHaveLength(0);
  });

  it("does not load definitions in the list projection", async () => {
    const form = await createFormFor(ownerId, workspaceId, "Projection");
    const { listForms } = await import("./forms.service");
    const result = await listForms(ownerId, workspaceId, {
      query: "Projection",
      status: "all",
      page: 1,
    });
    expect(result.forms[0]?.id).toBe(form.id);
    expect(result.forms[0]).not.toHaveProperty("draftDefinition");
    expect(result.forms[0]).not.toHaveProperty("definitionRevision");
  });
});
