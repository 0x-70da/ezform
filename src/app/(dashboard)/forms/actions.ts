"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/server/auth/session";
import { getWorkspaceContext } from "@/server/modules/workspaces/workspace-context";
import {
  archiveForm,
  closeForm,
  createForm,
  deleteForm,
  duplicateForm,
  FormError,
  publishForm,
  reopenForm,
  restoreForm,
  saveFormDefinition,
  updateForm,
} from "@/server/modules/forms/forms.service";
import {
  createFormSchema,
  formIdSchema,
  updateFormSchema,
  saveFormDefinitionActionSchema,
} from "@/server/modules/forms/forms.schemas";

function value(data: FormData, key: string) {
  const entry = data.get(key);
  return typeof entry === "string" ? entry : "";
}

function errorCode(error: unknown): never {
  if (error instanceof FormError)
    redirect(`/forms?error=${error.code.toLowerCase()}`);
  throw error;
}

function refresh() {
  revalidatePath("/forms");
}

export async function createFormAction(data: FormData) {
  const session = await requireSession();
  const { active } = await getWorkspaceContext(session.user.id);
  const parsed = createFormSchema.safeParse({
    title: value(data, "title"),
    description: value(data, "description"),
    slug: value(data, "slug"),
  });
  if (!parsed.success) redirect("/forms?error=invalid_input");
  try {
    const form = await createForm(session.user.id, active.id, parsed.data);
    refresh();
    redirect(`/forms/${form.id}`);
  } catch (error) {
    errorCode(error);
  }
}

export async function updateFormAction(formId: string, data: FormData) {
  const session = await requireSession();
  const { active } = await getWorkspaceContext(session.user.id);
  const id = formIdSchema.safeParse(formId);
  const parsed = updateFormSchema.safeParse({
    title: value(data, "title"),
    description: value(data, "description"),
    slug: value(data, "slug"),
  });
  if (!id.success || !parsed.success)
    redirect(`/forms/${encodeURIComponent(formId)}?error=invalid_input`);
  try {
    await updateForm(session.user.id, active.id, id.data, parsed.data);
    revalidatePath(`/forms/${id.data}`);
    refresh();
    redirect(`/forms/${id.data}?notice=saved`);
  } catch (error) {
    errorCode(error);
  }
}

export async function duplicateFormAction(data: FormData) {
  const session = await requireSession();
  const { active } = await getWorkspaceContext(session.user.id);
  const id = formIdSchema.safeParse(value(data, "formId"));
  if (!id.success) redirect("/forms?error=invalid_input");
  try {
    const copy = await duplicateForm(session.user.id, active.id, id.data);
    refresh();
    redirect(`/forms/${copy.id}`);
  } catch (error) {
    errorCode(error);
  }
}

async function runLifecycle(
  data: FormData,
  action: "archive" | "restore" | "delete",
) {
  const session = await requireSession();
  const { active } = await getWorkspaceContext(session.user.id);
  const id = formIdSchema.safeParse(value(data, "formId"));
  if (!id.success) redirect("/forms?error=invalid_input");
  try {
    if (action === "archive")
      await archiveForm(session.user.id, active.id, id.data);
    else if (action === "restore")
      await restoreForm(session.user.id, active.id, id.data);
    else
      await deleteForm(
        session.user.id,
        active.id,
        id.data,
        value(data, "confirmation"),
      );
    revalidatePath("/forms");
    revalidatePath(`/forms/${id.data}`);
    redirect(
      action === "delete" ? "/forms?notice=deleted" : "/forms?notice=updated",
    );
  } catch (error) {
    errorCode(error);
  }
}

async function runPublishLifecycle(
  data: FormData,
  action: "publish" | "close" | "reopen",
) {
  const session = await requireSession();
  const { active } = await getWorkspaceContext(session.user.id);
  const rawId = value(data, "formId");
  const id = formIdSchema.safeParse(rawId);
  if (!id.success)
    redirect(`/forms/${encodeURIComponent(rawId)}?error=invalid_input`);
  try {
    if (action === "publish")
      await publishForm(session.user.id, active.id, id.data);
    else if (action === "close")
      await closeForm(session.user.id, active.id, id.data);
    else await reopenForm(session.user.id, active.id, id.data);
    revalidatePath("/forms");
    revalidatePath(`/forms/${id.data}`);
    const notice =
      action === "publish"
        ? "published"
        : action === "close"
          ? "closed"
          : "reopened";
    redirect(`/forms/${id.data}?notice=${notice}`);
  } catch (error) {
    if (error instanceof FormError)
      redirect(`/forms/${id.data}?error=${error.code.toLowerCase()}`);
    throw error;
  }
}

export async function publishFormAction(data: FormData) {
  return runPublishLifecycle(data, "publish");
}
export async function closeFormAction(data: FormData) {
  return runPublishLifecycle(data, "close");
}
export async function reopenFormAction(data: FormData) {
  return runPublishLifecycle(data, "reopen");
}

export async function archiveFormAction(data: FormData) {
  return runLifecycle(data, "archive");
}
export async function restoreFormAction(data: FormData) {
  return runLifecycle(data, "restore");
}
export async function deleteFormAction(data: FormData) {
  return runLifecycle(data, "delete");
}

export type SaveBuilderDefinitionResult =
  | { ok: true; revision: number }
  | {
      ok: false;
      code:
        | "INVALID_INPUT"
        | "INVALID_DEFINITION"
        | "FORBIDDEN"
        | "NOT_FOUND"
        | "CONFLICT"
        | "INVALID_TRANSITION";
      message: string;
    };

const saveDefinitionMessages: Record<
  Extract<SaveBuilderDefinitionResult, { ok: false }>["code"],
  string
> = {
  INVALID_INPUT:
    "The save request was invalid. Reload this page and try again.",
  INVALID_DEFINITION:
    "The form structure is invalid. Review your edits and try again.",
  FORBIDDEN: "You do not have permission to edit this form.",
  NOT_FOUND: "This form is no longer available.",
  CONFLICT:
    "This form changed since it was loaded. Reload to get the latest version.",
  INVALID_TRANSITION: "This form can no longer be edited.",
};

export async function saveBuilderDefinitionAction(
  input: unknown,
): Promise<SaveBuilderDefinitionResult> {
  const parsed = saveFormDefinitionActionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "INVALID_INPUT",
      message: saveDefinitionMessages.INVALID_INPUT,
    };
  }

  const session = await requireSession();
  const { active } = await getWorkspaceContext(session.user.id);
  try {
    const saved = await saveFormDefinition(
      session.user.id,
      active.id,
      parsed.data.formId,
      {
        definition: parsed.data.definition,
        expectedRevision: parsed.data.expectedRevision,
      },
    );
    revalidatePath("/forms");
    revalidatePath(`/forms/${parsed.data.formId}`);
    revalidatePath(`/forms/${parsed.data.formId}/builder`);
    return { ok: true, revision: saved.revision };
  } catch (error) {
    if (error instanceof FormError && error.code in saveDefinitionMessages) {
      const code = error.code as keyof typeof saveDefinitionMessages;
      return { ok: false, code, message: saveDefinitionMessages[code] };
    }
    throw error;
  }
}
