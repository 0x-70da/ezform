import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requireSession } from "@/server/auth/session";
import { getWorkspaceContext } from "@/server/modules/workspaces/workspace-context";
import { createWorkspaceAction, selectWorkspaceAction } from "./actions";

export const instant = false;

const notices: Record<string, string> = {
  "workspace-deleted":
    "Workspace deleted. A default workspace will be created the next time you enter workspace management.",
  "workspace-left": "You left the workspace.",
};

const errors: Record<string, string> = {
  forbidden: "You do not have permission to create or open that workspace.",
  "invalid-name": "Enter a workspace name between 2 and 80 characters.",
  "invalid-workspace": "Select a valid workspace.",
  owner_invariant:
    "Workspace ownership needs administrator attention. No changes were made.",
  rate_limited: "Too many requests. Wait a minute and try again.",
};

export default async function WorkspacesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const session = await requireSession();
  const [{ memberships, active }, params] = await Promise.all([
    getWorkspaceContext(session.user.id),
    searchParams,
  ]);
  const canCreateWorkspace = memberships.some(
    (workspace) => workspace.role === "OWNER",
  );

  return (
    <div className="mx-auto max-w-4xl">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link
            href="/account"
            className="text-sm font-semibold text-primary hover:underline"
          >
            FormFlow · Account
          </Link>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Your workspaces
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Choose a workspace or create another. Access is checked against your
            membership every time.
          </p>
        </div>
        <Link
          href="/account"
          className={buttonVariants({ variant: "outline" })}
        >
          Account settings
        </Link>
      </header>

      {params.notice && notices[params.notice] ? (
        <p
          role="status"
          className="mb-5 rounded-xl border border-primary/20 bg-accent p-4 text-sm text-accent-foreground"
        >
          {notices[params.notice]}
        </p>
      ) : null}
      {params.error && errors[params.error] ? (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
        >
          {errors[params.error]}
        </p>
      ) : null}

      <section aria-labelledby="workspace-list-heading" className="space-y-3">
        <h2 id="workspace-list-heading" className="text-lg font-semibold">
          Available workspaces
        </h2>
        {memberships.map((workspace) => (
          <Card key={workspace.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{workspace.name}</h3>
                  {active.id === workspace.id ? <Badge>Active</Badge> : null}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your role: {workspace.role.toLowerCase()}
                  {active.id === workspace.id ? " · Current workspace" : ""}
                </p>
              </div>
              <form action={selectWorkspaceAction}>
                <input type="hidden" name="workspaceId" value={workspace.id} />
                <Button
                  type="submit"
                  variant={active.id === workspace.id ? "default" : "outline"}
                >
                  {active.id === workspace.id
                    ? "Open workspace"
                    : "Set as active"}
                </Button>
              </form>
            </CardContent>
          </Card>
        ))}
      </section>

      {canCreateWorkspace ? (
        <Card id="create-workspace" className="mt-8 scroll-mt-24">
          <CardHeader>
            <CardTitle>Create a workspace</CardTitle>
            <CardDescription>
              Owners can add another workspace and switch between them at any
              time.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              action={createWorkspaceAction}
              className="flex flex-wrap items-end gap-3"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <Label htmlFor="new-workspace-name">Workspace name</Label>
                <Input
                  id="new-workspace-name"
                  name="name"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder="Workspace name"
                />
              </div>
              <Button type="submit">Create workspace</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
