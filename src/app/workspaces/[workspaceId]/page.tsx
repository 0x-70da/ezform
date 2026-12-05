import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireSession } from "@/server/auth/session";
import {
  WorkspaceError,
  getWorkspaceDetails,
  listUserWorkspaces,
} from "@/server/modules/workspaces/workspace.service";
import {
  canAssignRole,
  canManageMember,
} from "@/server/modules/workspaces/workspace-policy";
import {
  changeMemberRoleAction,
  deleteWorkspaceAction,
  inviteMemberAction,
  leaveWorkspaceAction,
  removeMemberAction,
  resendInvitationAction,
  revokeInvitationAction,
  selectWorkspaceAction,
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
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/20";
const buttonClass =
  "rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800";
const secondaryButtonClass =
  "rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:border-emerald-700";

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

  const workspaces = await listUserWorkspaces(session.user.id);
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
  const membersForTransfer = details.members.filter(
    (member) => member.userId !== session.user.id,
  );

  return (
    <main className="min-h-screen bg-[#f7f8f5] px-5 py-10 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <Link
              href="/workspaces"
              className="text-sm font-semibold text-emerald-800 hover:underline"
            >
              ← All workspaces
            </Link>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {details.name}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Signed in as {session.user.email} · {details.role.toLowerCase()}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <form action={selectWorkspaceAction}>
              <input type="hidden" name="workspaceId" value={details.id} />
              <button type="submit" className={secondaryButtonClass}>
                Set as active
              </button>
            </form>
            <Link href="/account" className={secondaryButtonClass}>
              Account settings
            </Link>
          </div>
        </header>

        {query.notice && notices[query.notice] ? (
          <p
            role="status"
            className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
          >
            {notices[query.notice]}
          </p>
        ) : null}
        {query.error && errors[query.error] ? (
          <p
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            {errors[query.error]}
          </p>
        ) : null}

        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-700">
            Switch workspace
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {workspaces.map((workspace) => (
              <form action={selectWorkspaceAction} key={workspace.id}>
                <input type="hidden" name="workspaceId" value={workspace.id} />
                <button
                  type="submit"
                  aria-current={
                    workspace.id === details.id ? "page" : undefined
                  }
                  className={
                    workspace.id === details.id
                      ? "rounded-xl bg-slate-950 px-3 py-2 text-sm font-semibold text-white"
                      : secondaryButtonClass
                  }
                >
                  {workspace.name}
                </button>
              </form>
            ))}
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">Members</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {details.members.length}{" "}
                    {details.members.length === 1 ? "member" : "members"} ·
                    roles control workspace administration.
                  </p>
                </div>
              </div>
              <ul className="mt-5 divide-y divide-slate-100">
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
                        <p className="mt-0.5 break-all text-sm text-slate-600">
                          {member.email}
                        </p>
                        <p className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-500">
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
                              className="rounded-xl border border-red-200 px-3 py-2 text-sm font-medium text-red-800 hover:bg-red-50"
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
                  className="mt-5 border-t border-slate-100 pt-5"
                >
                  <input type="hidden" name="workspaceId" value={details.id} />
                  <button
                    type="submit"
                    className="text-sm font-medium text-red-800 underline-offset-4 hover:underline"
                  >
                    Leave this workspace
                  </button>
                </form>
              ) : null}
            </section>

            {isAdmin ? (
              <>
                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h2 className="text-lg font-semibold">Invite a member</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Invitations expire after seven days and can only be accepted
                    by the verified invited address.
                  </p>
                  <form
                    action={inviteMemberAction}
                    className="mt-5 grid gap-3 sm:grid-cols-[1fr_150px_auto]"
                  >
                    <input
                      type="hidden"
                      name="workspaceId"
                      value={details.id}
                    />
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

                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h2 className="text-lg font-semibold">Pending invitations</h2>
                  {details.pendingInvitations.length ? (
                    <ul className="mt-4 divide-y divide-slate-100">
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
                              <p className="mt-1 text-sm text-slate-600">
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
                                    className="rounded-xl border border-red-200 px-3 py-2 text-sm font-medium text-red-800 hover:bg-red-50"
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
                    <p className="mt-3 text-sm text-slate-600">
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
                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h2 className="text-lg font-semibold">Workspace settings</h2>
                  <form
                    action={renameWorkspaceAction}
                    className="mt-4 space-y-3"
                  >
                    <input
                      type="hidden"
                      name="workspaceId"
                      value={details.id}
                    />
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

                <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
                  <h2 className="text-lg font-semibold text-amber-950">
                    Transfer ownership
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-amber-950">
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
                      <label
                        htmlFor="new-owner"
                        className="text-sm font-medium"
                      >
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
                      <label className="flex items-start gap-2 text-sm text-amber-950">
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
                        className="rounded-xl bg-amber-900 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-950"
                      >
                        Transfer ownership
                      </button>
                    </form>
                  ) : (
                    <p className="mt-3 text-sm text-amber-950">
                      Invite a member before transferring ownership.
                    </p>
                  )}
                </section>

                <section className="rounded-2xl border border-red-200 bg-white p-6">
                  <h2 className="text-lg font-semibold text-red-900">
                    Delete workspace
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    This permanently removes the workspace and its pending
                    invitations. Remove every other member first. An empty last
                    workspace may be deleted; a default workspace returns on
                    your next visit.
                  </p>
                  <form
                    action={deleteWorkspaceAction}
                    className="mt-4 space-y-3"
                  >
                    <input
                      type="hidden"
                      name="workspaceId"
                      value={details.id}
                    />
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
                      className="rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
                    >
                      Delete workspace
                    </button>
                  </form>
                </section>
              </>
            ) : (
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-semibold">Workspace role</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {details.role === "ADMIN"
                    ? "Admins can invite and manage editor/viewer members. Owners control workspace settings and ownership."
                    : "Editors and viewers can access workspace content when available. Workspace management is reserved for admins and owners."}
                </p>
              </section>
            )}
          </aside>
        </section>
      </div>
    </main>
  );
}
