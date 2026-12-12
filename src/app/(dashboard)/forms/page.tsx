import Link from "next/link";
import { notFound } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { requireSession } from "@/server/auth/session";
import { getWorkspaceContext } from "@/server/modules/workspaces/workspace-context";
import { canManageForm } from "@/server/modules/forms/forms-policy";
import { listForms } from "@/server/modules/forms/forms.service";
import { listFormsSchema } from "@/server/modules/forms/forms.schemas";
import { FormRowActions } from "@/features/forms/components/form-row-actions";
import { createFormAction } from "./actions";

export const instant = false;

const messages: Record<string, string> = {
  invalid_input: "Check the form fields and try again.",
  slug_taken: "That slug is already in use. Choose another one.",
  forbidden: "You do not have permission to perform that action.",
  not_found: "That form is no longer available.",
  invalid_transition: "That lifecycle action is not available for this form.",
  confirmation_required: "Type DELETE in the confirmation field to continue.",
  conflict: "This form changed since you loaded it. Reload and try again.",
  invalid_definition: "This form's structure could not be loaded.",
};

export default async function FormsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    page?: string;
    error?: string;
    notice?: string;
  }>;
}) {
  const session = await requireSession();
  const [{ active }, query] = await Promise.all([
    getWorkspaceContext(session.user.id),
    searchParams,
  ]);
  const parsed = listFormsSchema.safeParse({
    query: query.q,
    status: query.status,
    page: query.page,
  });
  if (!parsed.success) notFound();
  const result = await listForms(session.user.id, active.id, parsed.data);
  const canCreate = canManageForm(active.role, "create");
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{active.name}</p>
          <h1 className="text-3xl font-semibold tracking-tight">Forms</h1>
          <p className="mt-1 text-muted-foreground">
            Manage drafts, their structure, and metadata.
          </p>
        </div>
      </header>
      {query.error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm"
        >
          {messages[query.error] ?? "The action could not be completed."}
        </p>
      ) : null}
      {query.notice ? (
        <p
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm"
        >
          {query.notice === "deleted" ? "Form deleted." : "Form updated."}
        </p>
      ) : null}
      {canCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>Create a form</CardTitle>
            <CardDescription>
              New forms start as drafts with a validated empty structure.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              action={createFormAction}
              className="grid gap-4 sm:grid-cols-2"
            >
              <label className="grid gap-2 text-sm font-medium">
                Title
                <input
                  name="title"
                  required
                  maxLength={120}
                  className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
                />
              </label>
              <label className="grid gap-2 text-sm font-medium">
                Slug{" "}
                <span className="font-normal text-muted-foreground">
                  Optional; generated when blank
                </span>
                <input
                  name="slug"
                  maxLength={80}
                  pattern="[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*"
                  className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
                />
              </label>
              <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                Description
                <textarea
                  name="description"
                  rows={3}
                  maxLength={1000}
                  className="rounded-lg border border-input bg-background px-3 py-2 font-normal"
                />
              </label>
              <div className="sm:col-span-2">
                <Button type="submit">Create draft</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Search
          <input
            name="q"
            defaultValue={parsed.data.query}
            maxLength={120}
            className="rounded-lg border border-input bg-background px-3 py-2"
          />
        </label>
        <label className="grid gap-1 text-sm">
          Status
          <select
            name="status"
            defaultValue={parsed.data.status}
            className="rounded-lg border border-input bg-background px-3 py-2"
          >
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="all">All</option>
          </select>
        </label>
        <Button type="submit" variant="outline">
          Apply filters
        </Button>
      </form>
      {result.forms.length ? (
        <div className="grid gap-3">
          {result.forms.map((form) => (
            <Card key={form.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="min-w-0">
                  <Link
                    href={`/forms/${form.id}`}
                    className="font-semibold hover:underline"
                  >
                    {form.title}
                  </Link>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    {form.description || "No description"} · /{form.slug}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge
                    variant={
                      form.status === "ARCHIVED" ? "secondary" : "outline"
                    }
                  >
                    {form.status.toLowerCase()}
                  </Badge>
                  <FormRowActions
                    formId={form.id}
                    title={form.title}
                    canUpdate={
                      canManageForm(active.role, "update") &&
                      (form.status === "DRAFT" || form.status === "ARCHIVED")
                    }
                    canDuplicate={canManageForm(active.role, "duplicate")}
                    canArchive={
                      canManageForm(active.role, "archive") &&
                      form.status === "DRAFT"
                    }
                    canRestore={
                      canManageForm(active.role, "restore") &&
                      form.status === "ARCHIVED"
                    }
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Empty className="rounded-xl border border-dashed">
          <EmptyHeader>
            <EmptyTitle>
              {parsed.data.query
                ? "No matching forms"
                : parsed.data.status === "archived"
                  ? "No archived forms"
                  : "No forms yet"}
            </EmptyTitle>
            <EmptyDescription>
              {parsed.data.query
                ? "Try another search term."
                : "Create a draft to begin organizing a form."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {result.total > result.pageSize ? (
        <nav
          aria-label="Forms pages"
          className="flex items-center justify-between"
        >
          <span className="text-sm text-muted-foreground">
            Page {result.page} of {Math.ceil(result.total / result.pageSize)}
          </span>
          {result.page < Math.ceil(result.total / result.pageSize) ? (
            <Link
              className={buttonVariants({ variant: "outline" })}
              href={`/forms?${new URLSearchParams({ q: parsed.data.query, status: parsed.data.status, page: String(result.page + 1) })}`}
            >
              Next page
            </Link>
          ) : null}
        </nav>
      ) : null}
    </main>
  );
}
