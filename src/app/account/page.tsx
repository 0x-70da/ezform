import { Suspense } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import { requireSession } from "@/server/auth/session";
import { auth } from "@/server/auth";
import {
  ChangePasswordForm,
  ProfileForm,
  SessionManager,
  SignOutButton,
} from "@/components/auth/account-forms";

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <main
          className="min-h-screen bg-[#f7f8f5] px-5 py-10 text-slate-950 sm:px-8"
          aria-busy="true"
        >
          <div className="mx-auto max-w-3xl text-sm text-slate-600">
            Loading account settings…
          </div>
        </main>
      }
    >
      <AccountSettings />
    </Suspense>
  );
}

async function AccountSettings() {
  const current = await requireSession();
  const imageUrl = getSafeImageUrl(current.user.image);
  const sessions = await auth.api.listSessions({ headers: await headers() });
  const safeSessions = sessions.map((session) => ({
    id: session.id,
    createdAt: session.createdAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    userAgent: session.userAgent ?? null,
  }));

  return (
    <main className="min-h-screen bg-[#f7f8f5] px-5 py-10 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-emerald-800">FormFlow</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              Account settings
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/workspaces"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:border-emerald-700"
            >
              Manage workspaces
            </Link>
            <SignOutButton />
          </div>
        </header>

        <div className="grid gap-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold">Profile</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-[1fr_2fr]">
              <div>
                <div className="mb-5 grid size-14 place-items-center overflow-hidden rounded-full bg-emerald-100 text-lg font-semibold text-emerald-900">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt="Profile"
                      width={56}
                      height={56}
                      referrerPolicy="no-referrer"
                      className="size-full object-cover"
                    />
                  ) : (
                    current.user.name.slice(0, 1).toUpperCase()
                  )}
                </div>
                <p className="text-sm text-slate-500">Email address</p>
                <p className="mt-1 break-all text-sm font-medium">
                  {current.user.email}
                </p>
                <p className="mt-3 text-sm text-slate-500">Email status</p>
                <p className="mt-1 text-sm font-medium">
                  {current.user.emailVerified ? "Verified" : "Not verified"}
                </p>
              </div>
              <ProfileForm name={current.user.name} />
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold">Password</h2>
            <p className="mt-1 text-sm text-slate-600">
              Changing your password signs out your other active sessions.
            </p>
            <div className="mt-5 max-w-lg">
              <ChangePasswordForm />
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold">Active sessions</h2>
            <p className="mb-5 mt-1 text-sm text-slate-600">
              Review signed-in devices and revoke other sessions. Session tokens
              are never shown.
            </p>
            <SessionManager
              sessions={safeSessions}
              currentSessionId={current.session.id}
            />
          </section>

          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
            <h2 className="text-lg font-semibold">Account deletion</h2>
            <p className="mt-2 text-sm leading-6 text-amber-950">
              Account deletion is not available. Transfer workspace ownership
              and resolve workspace data before any future account deletion
              flow.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

function getSafeImageUrl(image: string | null | undefined) {
  if (!image) {
    return null;
  }

  try {
    const url = new URL(image);
    if (
      (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
    ) {
      return url.href;
    }
  } catch {
    return null;
  }

  return null;
}
