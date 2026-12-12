import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/server/auth/session";
import { getWorkspaceContext } from "@/server/modules/workspaces/workspace-context";
import {
  WorkspaceError,
  getWorkspaceDetails,
} from "@/server/modules/workspaces/workspace.service";
import {
  canAssignRole,
  canManageMember,
} from "@/server/modules/workspaces/workspace-policy";
import { canManageForm } from "@/server/modules/forms/forms-policy";
import { listForms } from "@/server/modules/forms/forms.service";
import {
  changeMemberRoleAction,
  deleteWorkspaceAction,
  inviteMemberAction,
  leaveWorkspaceAction,
  removeMemberAction,
  resendInvitationAction,
  revokeInvitationAction,
  transferOwnershipAction,
  renameWorkspaceAction,
} from "../actions";

export const instant = false;

const notices: Record<string, string> = {
  "workspace-updated": "Workspace settings saved.",
  "ownership-transferred": "Workspace ownership was transferred.",
  "member-role-updated": "Member role updated.",
  "member-removed": "Member removed from the workspace.",
  "invitation-sent": "Invitation sent.",
  "invitation-resent":
    "A new invitation link was sent; the previous link is no longer valid.",
  "invitation-revoked": "Invitation revoked.",
  "invitation-accepted": "You joined the workspace.",
};

const errors: Record<string, string> = {
  forbidden: "You do not have permission to perform that action.",
  invalid_input: "Check the submitted values and try again.",
  invalid_name: "Enter a workspace name between 2 and 80 characters.",
  members_remain: "Remove all other members before deleting this workspace.",
  forms_remain:
    "Delete this workspace's forms before deleting the workspace. Its forms are unchanged.",
  already_member: "This account is already a member of the workspace.",
  invitation_not_found: "That invitation is no longer available.",
  invitation_expired:
    "That invitation has expired. Ask a workspace admin to resend it.",
  invitation_revoked: "That invitation was revoked.",
  invitation_accepted: "That invitation has already been accepted.",
  invitation_email_mismatch:
    "Sign in with the verified email address the invitation was sent to.",
  email_delivery_failed:
    "The invitation could not be delivered. Check email configuration and try again.",
  rate_limited: "Too many requests. Wait a minute and try again.",
  owner_invariant:
    "Workspace ownership needs administrator attention. No changes were made.",
};

const inputClass =
  "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";
const buttonClass =
  "rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90";
const secondaryButtonClass =
  "rounded-xl border border-input bg-background px-3 py-2 text-sm font-medium hover:border-primary";

export default async function WorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const session = await requireSession();
  const [{ workspaceId }, query] = await Promise.all([params, searchParams]);
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      workspaceId,
    )
  ) {
    notFound();
  }

  const { memberships: workspaces, active } = await getWorkspaceContext(
    session.user.id,
  );
  // Only the active workspace can be opened; activating another workspace
  // is done from the workspaces list ("Set as active").
  if (workspaceId !== active.id) {
    redirect("/workspaces");
  }
  let details: Awaited<ReturnType<typeof getWorkspaceDetails>>;
  try {
    details = await getWorkspaceDetails(session.user.id, workspaceId);
  } catch (error) {
    if (error instanceof WorkspaceError && error.code === "NOT_FOUND") {
      const fallback = workspaces[0];
      if (fallback) {
        redirect(`/workspaces/${fallback.id}`);
      }
      notFound();
    }
    throw error;
  }
  const isOwner = details.role === "OWNER";
  const isAdmin = details.role === "ADMIN" || isOwner;
  const workspaceForms = await listForms(session.user.id, workspaceId, {
    query: "",
    status: "all",
    page: 1,
  });
  const canCreateForm = canManageForm(details.role, "create");
  const membersForTransfer = details.members.filter(
    (member) => member.userId !== session.user.id,
  );

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          <Link
            href="/workspaces"
            className="text-sm font-semibold text-primary hover:underline"
          >
            ← All workspaces
          </Link>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            {details.name}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Signed in as {session.user.email} · {details.role.toLowerCase()}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/account" className={secondaryButtonClass}>
            Account settings
          </Link>
        </div>
      </header>

      {query.notice && notices[query.notice] ? (
        <p
          role="status"
          className="mb-5 rounded-xl border border-primary/20 bg-accent p-4 text-sm text-accent-foreground"
        >
          {notices[query.notice]}
        </p>
      ) : null}
      {query.error && errors[query.error] ? (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive"
        >
          {errors[query.error]}
        </p>
      ) : null}

      <section className="mb-8 rounded-2xl border border-border bg-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">Forms</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Forms in this workspace, most recently updated first.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canCreateForm ? (
              <Link href="/forms" className={buttonClass}>
                New form
              </Link>
            ) : null}
            <Link href="/forms" className={secondaryButtonClass}>
              View all forms
            </Link>
          </div>
        </div>
        {workspaceForms.forms.length > 0 ? (
          <ul className="mt-4 divide-y divide-border">
            {workspaceForms.forms.slice(0, 10).map((form) => (
              <li key={form.id}>
                <Link
                  href={`/forms/${form.id}`}
                  className="group flex items-center justify-between gap-3 py-3"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium group-hover:underline">
                      {form.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      Updated {form.updatedAt.toLocaleDateString()}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-xs font-medium capitalize text-muted-foreground">
                    {form.status.toLowerCase()}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">
            No forms yet in this workspace.
            {canCreateForm ? " Create your first form to get started." : ""}
          </p>
        )}
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Members</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {details.members.length}{" "}
                  {details.members.length === 1 ? "member" : "members"} · roles
                  control workspace administration.
                </p>
              </div>
            </div>
            <ul className="mt-5 divide-y divide-border">
              {details.members.map((member) => {
                const manageable =
                  member.userId !== session.user.id &&
                  canManageMember(details.role, member.role);
                const canChangeRole =
                  manageable &&
                  canAssignRole(details.role, member.role, "EDITOR");
                return (
                  <li
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-[180px]">
                      <p className="font-medium">{member.name}</p>
                      <p className="mt-0.5 break-all text-sm text-muted-foreground">
                        {member.email}
                      </p>
                      <p className="mt-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {member.role.toLowerCase()}
                        {member.userId === session.user.id ? " · you" : ""}
                      </p>
                    </div>
                    {manageable ? (
                      <div className="flex flex-wrap gap-2">
                        {canChangeRole ? (
                          <form
                            action={changeMemberRoleAction}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="hidden"
                              name="workspaceId"
                              value={details.id}
                            />
                            <input
                              type="hidden"
                              name="memberId"
                              value={member.id}
                            />
                            <label
                              className="sr-only"
                              htmlFor={`role-${member.id}`}
                            >
                              Role for {member.email}
                            </label>
                            <select
                              id={`role-${member.id}`}
                              name="role"
                              defaultValue={
                                member.role === "ADMIN" ? "EDITOR" : "VIEWER"
                              }
                              className={inputClass}
                            >
                              {isOwner ? (
                                <option value="ADMIN">Admin</option>
                              ) : null}
                              <option value="EDITOR">Editor</option>
                              <option value="VIEWER">Viewer</option>
                            </select>
                            <button
                              type="submit"
                              className={secondaryButtonClass}
                            >
                              Update role
                            </button>
                          </form>
                        ) : null}
                        <form action={removeMemberAction}>
                          <input
                            type="hidden"
                            name="workspaceId"
                            value={details.id}
                          />
                          <input
                            type="hidden"
                            name="memberId"
                            value={member.id}
                          />
                          <button
                            type="submit"
                            className="rounded-xl border border-destructive/30 px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
                          >
                            Remove
                          </button>
                        </form>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            {!isOwner ? (
              <form
                action={leaveWorkspaceAction}
                className="mt-5 border-t border-border pt-5"
              >
                <input type="hidden" name="workspaceId" value={details.id} />
                <button
                  type="submit"
                  className="text-sm font-medium text-destructive underline-offset-4 hover:underline"
                >
                  Leave this workspace
                </button>
              </form>
            ) : null}
          </section>

          {isAdmin ? (
            <>
              <section
                id="invite-member"
                className="scroll-mt-24 rounded-2xl border border-border bg-card p-6"
              >
                <h2 className="text-lg font-semibold">Invite a member</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Invitations expire after seven days and can only be accepted
                  by the verified invited address.
                </p>
                <form
                  action={inviteMemberAction}
                  className="mt-5 grid gap-3 sm:grid-cols-[1fr_150px_auto]"
                >
                  <input type="hidden" name="workspaceId" value={details.id} />
                  <label className="sr-only" htmlFor="invite-email">
                    Email address
                  </label>
                  <input
                    id="invite-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    required
                    placeholder="name@example.com"
                    className={inputClass}
                  />
                  <label className="sr-only" htmlFor="invite-role">
                    Invited role
                  </label>
                  <select
                    id="invite-role"
                    name="role"
                    defaultValue="EDITOR"
                    className={inputClass}
                  >
                    {isOwner ? <option value="ADMIN">Admin</option> : null}
                    <option value="EDITOR">Editor</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                  <button type="submit" className={buttonClass}>
                    Send invite
                  </button>
                </form>
              </section>

              <section className="rounded-2xl border border-border bg-card p-6">
                <h2 className="text-lg font-semibold">Pending invitations</h2>
                {details.pendingInvitations.length ? (
                  <ul className="mt-4 divide-y divide-border">
                    {details.pendingInvitations.map((invitation) => {
                      const expired =
                        invitation.expiresAt.getTime() <= Date.now();
                      const canManageInvitation =
                        details.role === "OWNER" ||
                        (invitation.role !== "ADMIN" &&
                          invitation.role !== "OWNER");
                      return (
                        <li
                          key={invitation.id}
                          className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                        >
                          <div>
                            <p className="break-all font-medium">
                              {invitation.email}
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              {invitation.role.toLowerCase()} ·{" "}
                              {expired
                                ? "expired"
                                : `expires ${invitation.expiresAt.toLocaleDateString()}`}
                            </p>
                          </div>
                          {canManageInvitation ? (
                            <div className="flex gap-2">
                              <form action={resendInvitationAction}>
                                <input
                                  type="hidden"
                                  name="workspaceId"
                                  value={details.id}
                                />
                                <input
                                  type="hidden"
                                  name="invitationId"
                                  value={invitation.id}
                                />
                                <button
                                  type="submit"
                                  className={secondaryButtonClass}
                                >
                                  Resend
                                </button>
                              </form>
                              <form action={revokeInvitationAction}>
                                <input
                                  type="hidden"
                                  name="workspaceId"
                                  value={details.id}
                                />
                                <input
                                  type="hidden"
                                  name="invitationId"
                                  value={invitation.id}
                                />
                                <button
                                  type="submit"
                                  className="rounded-xl border border-destructive/30 px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
                                >
                                  Revoke
                                </button>
                              </form>
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">
                    There are no pending invitations.
                  </p>
                )}
              </section>
            </>
          ) : null}
        </div>

        <aside className="space-y-6">
          {isOwner ? (
            <>
              <section
                id="workspace-settings"
                className="scroll-mt-24 rounded-2xl border border-border bg-card p-6"
              >
                <h2 className="text-lg font-semibold">Workspace settings</h2>
                <form action={renameWorkspaceAction} className="mt-4 space-y-3">
                  <input type="hidden" name="workspaceId" value={details.id} />
                  <label
                    htmlFor="workspace-name"
                    className="text-sm font-medium"
                  >
                    Name
                  </label>
                  <input
                    id="workspace-name"
                    name="name"
                    defaultValue={details.name}
                    minLength={2}
                    maxLength={80}
                    required
                    className={inputClass}
                  />
                  <button type="submit" className={buttonClass}>
                    Save name
                  </button>
                </form>
              </section>

              <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6">
                <h2 className="text-lg font-semibold text-foreground">
                  Transfer ownership
                </h2>
                <p className="mt-2 text-sm leading-6 text-foreground">
                  You will become a regular member. The selected member will
                  become the only owner.
                </p>
                {membersForTransfer.length ? (
                  <form
                    action={transferOwnershipAction}
                    className="mt-4 space-y-3"
                  >
                    <input
                      type="hidden"
                      name="workspaceId"
                      value={details.id}
                    />
                    <label htmlFor="new-owner" className="text-sm font-medium">
                      New owner
                    </label>
                    <select
                      id="new-owner"
                      name="nextOwnerId"
                      required
                      className={inputClass}
                    >
                      <option value="">Select a member</option>
                      {membersForTransfer.map((member) => (
                        <option key={member.id} value={member.userId}>
                          {member.name} ({member.email})
                        </option>
                      ))}
                    </select>
                    <label
                      htmlFor="previous-owner-role"
                      className="text-sm font-medium"
                    >
                      Your new role
                    </label>
                    <select
                      id="previous-owner-role"
                      name="previousOwnerRole"
                      defaultValue="ADMIN"
                      className={inputClass}
                    >
                      <option value="ADMIN">Admin</option>
                      <option value="EDITOR">Editor</option>
                      <option value="VIEWER">Viewer</option>
                    </select>
                    <label className="flex items-start gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        name="confirmTransfer"
                        value="yes"
                        required
                        className="mt-1 accent-amber-800"
                      />
                      I confirm I am transferring workspace ownership.
                    </label>
                    <button
                      type="submit"
                      className="rounded-xl bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
                    >
                      Transfer ownership
                    </button>
                  </form>
                ) : (
                  <p className="mt-3 text-sm text-foreground">
                    Invite a member before transferring ownership.
                  </p>
                )}
              </section>

              <section className="rounded-2xl border border-destructive/30 bg-card p-6">
                <h2 className="text-lg font-semibold text-destructive">
                  Delete workspace
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  This permanently removes the workspace and its pending
                  invitations. Remove every other member first. An empty last
                  workspace may be deleted; a default workspace returns on your
                  next visit.
                </p>
                <form action={deleteWorkspaceAction} className="mt-4 space-y-3">
                  <input type="hidden" name="workspaceId" value={details.id} />
                  <label
                    htmlFor="delete-confirmation"
                    className="text-sm font-medium"
                  >
                    Type <span className="font-semibold">{details.name}</span>{" "}
                    to confirm
                  </label>
                  <input
                    id="delete-confirmation"
                    name="confirmation"
                    required
                    autoComplete="off"
                    className={inputClass}
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-white hover:bg-destructive/90"
                  >
                    Delete workspace
                  </button>
                </form>
              </section>
            </>
          ) : (
            <section className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold">Workspace role</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {details.role === "ADMIN"
                  ? "Admins can invite and manage editor/viewer members. Owners control workspace settings and ownership."
                  : "Editors and viewers can access workspace content when available. Workspace management is reserved for admins and owners."}
              </p>
            </section>
          )}
        </aside>
      </section>
    </div>
  );
}
