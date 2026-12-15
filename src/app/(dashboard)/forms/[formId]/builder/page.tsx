import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { FormBuilder } from "@/features/form-builder/components/form-builder";
import { requireSession } from "@/server/auth/session";
import { canManageForm } from "@/server/modules/forms/forms-policy";
import {
  FormError,
  getForm,
  getFormDefinition,
} from "@/server/modules/forms/forms.service";
import { formIdSchema } from "@/server/modules/forms/forms.schemas";
import { getWorkspaceContext } from "@/server/modules/workspaces/workspace-context";

export const instant = false;

export default async function FormBuilderPage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const session = await requireSession();
  const [{ formId }, { active }] = await Promise.all([
    params,
    getWorkspaceContext(session.user.id),
  ]);
  const parsedId = formIdSchema.safeParse(formId);
  if (!parsedId.success) notFound();

  let form;
  try {
    form = await getForm(session.user.id, active.id, parsedId.data);
  } catch (error) {
    if (
      error instanceof FormError &&
      (error.code === "NOT_FOUND" || error.code === "FORBIDDEN")
    ) {
      notFound();
    }
    throw error;
  }

  // Drafts stay editable in every status; respondents only see snapshots.

  try {
    const stored = await getFormDefinition(
      session.user.id,
      active.id,
      parsedId.data,
    );
    return (
      <FormBuilder
        key={`${session.user.id}:${form.id}`}
        formId={form.id}
        userId={session.user.id}
        title={form.title}
        status={form.status}
        initialDefinition={stored.definition}
        initialRevision={stored.revision}
        editable={canManageForm(active.role, "update")}
        canPublish={canManageForm(active.role, "publish")}
      />
    );
  } catch (error) {
    if (
      error instanceof FormError &&
      (error.code === "NOT_FOUND" || error.code === "FORBIDDEN")
    ) {
      notFound();
    }
    if (error instanceof FormError && error.code === "INVALID_DEFINITION") {
      return (
        <main className="mx-auto flex w-full max-w-3xl flex-col gap-6">
          <Link
            href={`/forms/${form.id}`}
            className={buttonVariants({
              variant: "link",
              className: "w-fit px-0",
            })}
          >
            ← Form details
          </Link>
          <Alert variant="destructive">
            <AlertTitle>Builder unavailable</AlertTitle>
            <AlertDescription>
              This form&apos;s structure could not be validated. No changes were
              made.
            </AlertDescription>
          </Alert>
        </main>
      );
    }
    throw error;
  }
}
