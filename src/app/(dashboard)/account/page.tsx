import { Suspense } from "react";
import { headers } from "next/headers";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSession } from "@/server/auth/session";
import { auth } from "@/server/auth";
import {
  ChangePasswordForm,
  ProfileForm,
  SessionManager,
  SignOutButton,
} from "@/components/auth/account-forms";
import { getSafeImageUrl } from "@/lib/user";

export const instant = false;

export default function AccountPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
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
    <div className="mx-auto max-w-3xl">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-primary">Account</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Account settings
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/workspaces"
            className={buttonVariants({ variant: "outline" })}
          >
            Manage workspaces
          </Link>
          <SignOutButton />
        </div>
      </header>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>
              Your account identity and public profile.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-[1fr_2fr]">
            <div>
              <div className="mb-5 grid size-14 place-items-center overflow-hidden rounded-full bg-accent text-lg font-semibold text-accent-foreground">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt=""
                    width={56}
                    height={56}
                    referrerPolicy="no-referrer"
                    className="size-full object-cover"
                  />
                ) : (
                  current.user.name.slice(0, 1).toUpperCase()
                )}
              </div>
              <p className="text-sm text-muted-foreground">Email address</p>
              <p className="mt-1 break-all text-sm font-medium">
                {current.user.email}
              </p>
              <p className="mt-3 text-sm text-muted-foreground">Email status</p>
              <p className="mt-1 text-sm font-medium">
                {current.user.emailVerified ? "Verified" : "Not verified"}
              </p>
            </div>
            <ProfileForm name={current.user.name} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>
              Changing your password signs out your other active sessions.
            </CardDescription>
          </CardHeader>
          <CardContent className="max-w-lg">
            <ChangePasswordForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active sessions</CardTitle>
            <CardDescription>
              Review signed-in devices and revoke other sessions. Session tokens
              are never shown.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SessionManager
              sessions={safeSessions}
              currentSessionId={current.session.id}
            />
          </CardContent>
        </Card>

        <Card className="border-amber-500/30 bg-amber-500/10">
          <CardHeader>
            <CardTitle>Account deletion</CardTitle>
            <CardDescription>
              Account deletion is not available. Transfer workspace ownership
              and resolve workspace data before any future account deletion
              flow.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

function AccountSkeleton() {
  return (
    <div className="mx-auto max-w-3xl" aria-busy="true">
      <div className="mb-8 space-y-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-9 w-64 max-w-full" />
      </div>
      <div className="grid gap-6">
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
      <span className="sr-only">Loading account settings</span>
    </div>
  );
}
