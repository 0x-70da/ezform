import Link from "next/link";
import { getSession } from "@/server/auth/session";
import { getWorkspaceInvitation } from "@/server/modules/workspaces/workspace.service";
import { invitationTokenSchema } from "@/server/modules/workspaces/workspace.schemas";
import { acceptInvitationAction } from "@/app/(dashboard)/workspaces/actions";

export const instant = false;

export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token: rawToken } = await searchParams;
  const parsedToken = invitationTokenSchema.safeParse(rawToken);
  const session = await getSession();
  const invitation = parsedToken.success
    ? await getWorkspaceInvitation(parsedToken.data)
    : null;
  const callbackURL = parsedToken.success
    ? `/invitations/accept?token=${parsedToken.data}`
    : "/workspaces";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8f5] px-5 py-12 text-slate-950">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <Link
          href="/"
          className="text-sm font-semibold text-emerald-800 hover:underline"
        >
          FormFlow
        </Link>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">
          Workspace invitation
        </h1>
        {!invitation ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            This invitation is invalid or no longer available. Ask a workspace
            owner or admin for a new invitation.
          </p>
        ) : invitation.accepted ? (
          <p
            role="status"
            className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700"
          >
            This invitation has already been accepted.
          </p>
        ) : invitation.revoked ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            This invitation has been revoked.
          </p>
        ) : invitation.expired ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            This invitation expired. Ask a workspace owner or admin to resend
            it.
          </p>
        ) : (
          <>
            <p className="mt-3 leading-7 text-slate-600">
              You have been invited to join{" "}
              <strong className="text-slate-950">
                {invitation.workspaceName}
              </strong>{" "}
              as a {invitation.role.toLowerCase()}.
            </p>
            <p className="mt-2 break-all text-sm text-slate-600">
              Invitation sent to{" "}
              <strong className="text-slate-800">{invitation.email}</strong>
            </p>
            {session ? (
              session.user.email.toLowerCase() !== invitation.email ? (
                <p
                  role="alert"
                  className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
                >
                  You are signed in as {session.user.email}. Sign in with the
                  invited verified email address to accept.
                </p>
              ) : !session.user.emailVerified ? (
                <p
                  role="alert"
                  className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
                >
                  Verify your email address before accepting this invitation.
                </p>
              ) : (
                <form action={acceptInvitationAction} className="mt-6">
                  <input type="hidden" name="token" value={parsedToken.data} />
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    Accept invitation
                  </button>
                </form>
              )
            ) : (
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <Link
                  href={`/login?callbackURL=${encodeURIComponent(callbackURL)}`}
                  className="rounded-xl bg-emerald-700 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Sign in to accept
                </Link>
                <Link
                  href={`/register?callbackURL=${encodeURIComponent(callbackURL)}`}
                  className="rounded-xl border border-slate-300 px-4 py-3 text-center text-sm font-semibold hover:border-emerald-700"
                >
                  Create an account
                </Link>
              </div>
            )}
          </>
        )}
        <p className="mt-7 text-center text-sm text-slate-500">
          Invitations require a verified account with the invited email address.
        </p>
      </section>
    </main>
  );
}
