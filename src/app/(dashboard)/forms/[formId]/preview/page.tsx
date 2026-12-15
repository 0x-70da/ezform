import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { PreviewForm } from "@/features/form-renderer/preview-form";
import { validateForPublishing } from "@/lib/form-definition";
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

export default async function FormPreviewPage({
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

  // Preview shows the saved draft in every status (publishing never
  // changes what the draft preview renders).

  const backLink = (
    <Link
      href={`/forms/${form.id}`}
      className={buttonVariants({ variant: "link", className: "w-fit px-0" })}
    >
      ← Form details
    </Link>
  );

  try {
    const stored = await getFormDefinition(
      session.user.id,
      active.id,
      parsedId.data,
    );
    const readiness = validateForPublishing(stored.definition, {
      title: form.title,
    });
    const canEdit = canManageForm(active.role, "update");

    return (
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        {backLink}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">
              {active.name} · Preview
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">
              {form.title}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={form.status === "ARCHIVED" ? "secondary" : "outline"}
            >
              {form.status.toLowerCase()}
            </Badge>
            <Badge>Preview</Badge>
            {canEdit ? (
              <Link
                href={`/forms/${form.id}/builder`}
                className={buttonVariants({ variant: "outline" })}
              >
                Open builder
              </Link>
            ) : null}
          </div>
        </header>

        <Alert>
          <AlertTitle>Saved draft preview</AlertTitle>
          <AlertDescription>
            You are previewing the last saved draft. Answers cannot be entered
            or submitted here, and this form is not published.
          </AlertDescription>
        </Alert>

        {readiness.ready ? (
          <Alert>
            <AlertTitle>No validation issues</AlertTitle>
            <AlertDescription>
              This draft passes publish-readiness validation. Publishing arrives
              in a later milestone.
            </AlertDescription>
          </Alert>
        ) : (
          <Alert variant="destructive">
            <AlertTitle>
              {readiness.issues.length}{" "}
              {readiness.issues.length === 1
                ? "issue would block publishing"
                : "issues would block publishing"}
            </AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-5">
                {readiness.issues.map((issue, index) => (
                  <li
                    key={`${issue.code}-${issue.questionId ?? "form"}-${index}`}
                  >
                    {issue.message}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        <PreviewForm definition={stored.definition} />
      </main>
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
          {backLink}
          <Alert variant="destructive">
            <AlertTitle>Preview unavailable</AlertTitle>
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
