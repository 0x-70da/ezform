import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireSession } from "@/server/auth/session";
import { getWorkspaceContext } from "@/server/modules/workspaces/workspace-context";
import { canManageForm } from "@/server/modules/forms/forms-policy";
import {
  FormError,
  getForm,
  getFormDefinition,
} from "@/server/modules/forms/forms.service";
import { formIdSchema } from "@/server/modules/forms/forms.schemas";
import {
  FormStructure,
  type FormStructureProps,
} from "@/features/forms/components/form-structure";
import {
  archiveFormAction,
  deleteFormAction,
  duplicateFormAction,
  restoreFormAction,
  updateFormAction,
} from "../actions";

export const instant = false;

export default async function FormPage({
  params,
  searchParams,
}: {
  params: Promise<{ formId: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const session = await requireSession();
  const [{ formId }, { active }, query] = await Promise.all([
    params,
    getWorkspaceContext(session.user.id),
    searchParams,
  ]);
  const id = formIdSchema.safeParse(formId);
  if (!id.success) notFound();
  let form;
  try {
    form = await getForm(session.user.id, active.id, id.data);
  } catch (error) {
    if (
      error instanceof FormError &&
      (error.code === "NOT_FOUND" || error.code === "FORBIDDEN")
    )
      notFound();
    throw error;
  }
  let structure: FormStructureProps;
  try {
    const definition = await getFormDefinition(
      session.user.id,
      active.id,
      id.data,
    );
    structure = { state: "ready", definition: definition.definition };
  } catch (error) {
    if (error instanceof FormError) {
      if (error.code === "NOT_FOUND" || error.code === "FORBIDDEN") notFound();
      if (error.code === "INVALID_DEFINITION")
        structure = { state: "unavailable" };
      else throw error;
    } else {
      throw error;
    }
  }
  const editable =
    canManageForm(active.role, "update") &&
    (form.status === "DRAFT" || form.status === "ARCHIVED");
  const canArchive =
    canManageForm(active.role, "archive") && form.status === "DRAFT";
  const canRestore =
    canManageForm(active.role, "restore") && form.status === "ARCHIVED";
  const canDelete =
    canManageForm(active.role, "delete") &&
    form.status !== "PUBLISHED" &&
    form.status !== "CLOSED";
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Link
        href="/forms"
        className={buttonVariants({ variant: "link", className: "w-fit px-0" })}
      >
        ← All forms
      </Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{active.name}</p>
          <h1 className="text-3xl font-semibold tracking-tight">
            {form.title}
          </h1>
        </div>
        <Badge variant={form.status === "ARCHIVED" ? "secondary" : "outline"}>
          {form.status.toLowerCase()}
        </Badge>
      </header>
      <div className="flex flex-wrap gap-2">
        {editable ? (
          <Link
            href={`/forms/${form.id}/builder`}
            className={buttonVariants({
              variant: "default",
              className: "w-fit",
            })}
          >
            Open builder
          </Link>
        ) : null}
        <Link
          href={`/forms/${form.id}/preview`}
          className={buttonVariants({ variant: "outline", className: "w-fit" })}
        >
          Preview form
        </Link>
      </div>
      {query.notice === "saved" ? (
        <p
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm"
        >
          Form details saved.
        </p>
      ) : null}
      {query.error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm"
        >
          {query.error === "slug_taken"
            ? "That slug is already in use."
            : "The action could not be completed. Check your access and try again."}
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Form details</CardTitle>
          <CardDescription>
            The structure is stored as a validated draft definition. Editing the
            structure in the UI arrives in a later milestone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {editable ? (
            <form
              action={updateFormAction.bind(null, form.id)}
              className="grid gap-4"
            >
              <label className="grid gap-2 text-sm font-medium">
                Title
                <input
                  name="title"
                  defaultValue={form.title}
                  required
                  maxLength={120}
                  className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
                />
              </label>
              <label className="grid gap-2 text-sm font-medium">
                Slug
                <input
                  name="slug"
                  defaultValue={form.slug}
                  required
                  maxLength={80}
                  pattern="[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*"
                  className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
                />
              </label>
              <label className="grid gap-2 text-sm font-medium">
                Description
                <textarea
                  name="description"
                  defaultValue={form.description ?? ""}
                  rows={4}
                  maxLength={1000}
                  className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
                />
              </label>
              <div>
                <Button type="submit">Save changes</Button>
              </div>
            </form>
          ) : (
            <dl className="grid gap-4 text-sm">
              <div>
                <dt className="font-medium">Slug</dt>
                <dd className="mt-1 text-muted-foreground">/{form.slug}</dd>
              </div>
              <div>
                <dt className="font-medium">Description</dt>
                <dd className="mt-1 whitespace-pre-wrap text-muted-foreground">
                  {form.description || "No description"}
                </dd>
              </div>
            </dl>
          )}
          <dl className="mt-6 grid gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
            <div>Created {form.createdAt.toLocaleDateString()}</div>
            <div>Last updated {form.updatedAt.toLocaleDateString()}</div>
          </dl>
        </CardContent>
      </Card>
      <FormStructure {...structure} />
      <Card>
        <CardHeader>
          <CardTitle>Lifecycle</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {canManageForm(active.role, "duplicate") ? (
            <form action={duplicateFormAction}>
              <input type="hidden" name="formId" value={form.id} />
              <Button type="submit" variant="outline">
                Duplicate as draft
              </Button>
            </form>
          ) : null}
          {canArchive ? (
            <form action={archiveFormAction}>
              <input type="hidden" name="formId" value={form.id} />
              <Button type="submit" variant="outline">
                Archive
              </Button>
            </form>
          ) : null}
          {canRestore ? (
            <form action={restoreFormAction}>
              <input type="hidden" name="formId" value={form.id} />
              <Button type="submit" variant="outline">
                Restore to drafts
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>
      {canDelete ? (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-destructive">
              Permanently delete
            </CardTitle>
            <CardDescription>
              This cannot be undone. Type DELETE to confirm.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              action={deleteFormAction}
              className="flex flex-wrap items-end gap-3"
            >
              <input type="hidden" name="formId" value={form.id} />
              <label className="grid gap-2 text-sm font-medium">
                Confirmation
                <input
                  name="confirmation"
                  required
                  autoComplete="off"
                  className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
                />
              </label>
              <Button type="submit" variant="destructive">
                Delete form
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </main>
  );
}
