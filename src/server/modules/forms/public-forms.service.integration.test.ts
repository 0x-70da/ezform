import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { describe } from "vitest";
import {
  createEmptyFormDefinition,
  createQuestion,
  formDefinitionSchema,
  type FormDefinition,
} from "@/lib/form-definition";
import { db, pool } from "@/server/db/client";
import {
  forms,
  formVersions,
  user,
  workspaceMembers,
  workspaces,
} from "@/server/db/schema";
import { getPublishedFormBySlug } from "./public-forms.service";

const describeDatabase =
  process.env.RUN_DB_INTEGRATION_TESTS === "1" ? describe : describe.skip;

describeDatabase("public published form loader", () => {
  const suffix = randomUUID().slice(0, 8);
  const ownerId = `pub-owner-${suffix}`;
  let workspaceId: string;

  async function insertForm(
    title: string,
    status: "DRAFT" | "PUBLISHED" | "CLOSED",
  ) {
    const [form] = await db
      .insert(forms)
      .values({
        workspaceId,
        createdBy: ownerId,
        title,
        slug: `pub-${randomUUID()}`,
        status,
        draftDefinition: createEmptyFormDefinition(),
      })
      .returning({ id: forms.id, slug: forms.slug });
    return form!;
  }

  async function publishForm(
    formId: string,
    definition: unknown,
    versionNumber = 1,
  ) {
    const [version] = await db
      .insert(formVersions)
      .values({
        formId,
        versionNumber,
        // Tests deliberately seed corrupt snapshots; the cast only
        // satisfies the column's typed JSONB at compile time.
        definition: definition as FormDefinition,
      })
      .returning({ id: formVersions.id });
    await db
      .update(forms)
      .set({ publishedVersionId: version!.id, publishedAt: new Date() })
      .where(eq(forms.id, formId));
    return version!;
  }

  beforeAll(async () => {
    await db.insert(user).values({
      id: ownerId,
      name: "Public Owner",
      email: `${ownerId}@example.test`,
      emailVerified: true,
    });
    const [workspace] = await db
      .insert(workspaces)
      .values({
        name: `Public Workspace ${suffix}`,
        slug: `public-workspace-${suffix}`,
        ownerId,
      })
      .returning({ id: workspaces.id });
    workspaceId = workspace!.id;
    await db.insert(workspaceMembers).values({
      workspaceId,
      userId: ownerId,
      role: "OWNER",
    });
  });

  afterAll(async () => {
    if (workspaceId) {
      await db.delete(forms).where(eq(forms.workspaceId, workspaceId));
      await db.delete(workspaces).where(eq(workspaces.id, workspaceId));
    }
    await db.delete(user).where(eq(user.id, ownerId));
    await pool.end();
  });

  it("returns null for drafts, unknown slugs, and malformed slugs", async () => {
    const draft = await insertForm("Draft only", "DRAFT");
    expect(await getPublishedFormBySlug(draft.slug)).toBeNull();
    expect(await getPublishedFormBySlug(`missing-${randomUUID()}`)).toBeNull();
    expect(await getPublishedFormBySlug("Not A Slug!")).toBeNull();
    expect(await getPublishedFormBySlug("")).toBeNull();
  });

  it("loads a published snapshot with only public fields", async () => {
    const form = await insertForm("Published form", "PUBLISHED");
    const definition = formDefinitionSchema.parse({
      ...createEmptyFormDefinition(),
      questions: [{ ...createQuestion("SHORT_TEXT"), title: "Name" }],
    });
    await publishForm(form.id, definition);

    const loaded = await getPublishedFormBySlug(form.slug);
    expect(loaded).toEqual({
      title: "Published form",
      description: null,
      slug: form.slug,
      definition,
      versionNumber: 1,
      publishedAt: expect.any(Date),
    });
    expect(loaded).not.toHaveProperty("workspaceId");
    expect(loaded).not.toHaveProperty("draftDefinition");
  });

  it("returns null for closed forms even with a snapshot", async () => {
    const form = await insertForm("Closed form", "CLOSED");
    await publishForm(form.id, createEmptyFormDefinition());
    expect(await getPublishedFormBySlug(form.slug)).toBeNull();
  });

  it("returns null when the published snapshot is corrupt", async () => {
    const form = await insertForm("Broken snapshot", "PUBLISHED");
    await publishForm(form.id, { schemaVersion: 2 });
    expect(await getPublishedFormBySlug(form.slug)).toBeNull();
  });

  it("cascades versions when the form is deleted", async () => {
    const form = await insertForm("Delete me", "PUBLISHED");
    const version = await publishForm(form.id, createEmptyFormDefinition());
    await db.delete(forms).where(eq(forms.id, form.id));
    const [remaining] = await db
      .select({ id: formVersions.id })
      .from(formVersions)
      .where(eq(formVersions.id, version.id));
    expect(remaining).toBeUndefined();
  });
});
