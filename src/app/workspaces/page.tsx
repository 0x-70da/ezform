import Link from "next/link";
import { cookies } from "next/headers";
import { requireSession } from "@/server/auth/session";
import { createWorkspaceAction, selectWorkspaceAction } from "./actions";
import { listUserWorkspaces } from "@/server/modules/workspaces/workspace.service";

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
  const [workspaces, params, cookieStore] = await Promise.all([
    listUserWorkspaces(session.user.id),
    searchParams,
    cookies(),
  ]);
  const storedActiveId = cookieStore.get("formflow_active_workspace")?.value;
  const activeId = workspaces.some(
    (workspace) => workspace.id === storedActiveId,
  )
    ? storedActiveId
    : workspaces[0]?.id;

  return (
    <main className="min-h-screen bg-[#f7f8f5] px-5 py-10 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              href="/account"
              className="text-sm font-semibold text-emerald-800 hover:underline"
            >
              FormFlow · Account
            </Link>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              Your workspaces
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              Choose a workspace or create another. Access is checked against
              your membership every time.
            </p>
          </div>
          <Link
            href="/account"
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:border-emerald-700"
          >
            Account settings
          </Link>
        </header>

        {params.notice && notices[params.notice] ? (
          <p
            role="status"
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
          >
            {notices[params.notice]}
          </p>
        ) : null}
        {params.error && errors[params.error] ? (
          <p
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            {errors[params.error]}
          </p>
        ) : null}

        <section aria-labelledby="workspace-list-heading" className="space-y-3">
          <h2 id="workspace-list-heading" className="text-lg font-semibold">
            Available workspaces
          </h2>
          {workspaces.map((workspace) => (
            <article
              key={workspace.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <h3 className="font-semibold">{workspace.name}</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Your role: {workspace.role.toLowerCase()}
                  {activeId === workspace.id ? " · Current workspace" : ""}
                </p>
              </div>
              <form action={selectWorkspaceAction}>
                <input type="hidden" name="workspaceId" value={workspace.id} />
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  {activeId === workspace.id
                    ? "Open workspace"
                    : "Switch workspace"}
                </button>
              </form>
            </article>
          ))}
        </section>

        {workspaces.some((workspace) => workspace.role === "OWNER") ? (
          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold">Create a workspace</h2>
            <form
              action={createWorkspaceAction}
              className="mt-5 flex flex-wrap gap-3"
            >
              <label className="sr-only" htmlFor="new-workspace-name">
                Workspace name
              </label>
              <input
                id="new-workspace-name"
                name="name"
                required
                minLength={2}
                maxLength={80}
                placeholder="Workspace name"
                className="min-w-0 flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Create workspace
              </button>
            </form>
          </section>
        ) : null}
      </div>
    </main>
  );
}
