import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { AppShell } from "@/components/shell/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { getSafeImageUrl } from "@/lib/user";
import { requireSession } from "@/server/auth/session";
import { getWorkspaceContext } from "@/server/modules/workspaces/workspace-context";

export const instant = false;

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}

async function AuthenticatedShell({ children }: { children: ReactNode }) {
  const session = await requireSession();
  const [{ memberships, active }, cookieStore] = await Promise.all([
    getWorkspaceContext(session.user.id),
    cookies(),
  ]);

  return (
    <AppShell
      user={{
        name: session.user.name,
        email: session.user.email,
        image: getSafeImageUrl(session.user.image),
      }}
      memberships={memberships}
      activeWorkspaceId={active.id}
      defaultSidebarOpen={cookieStore.get("sidebar_state")?.value !== "false"}
    >
      {children}
    </AppShell>
  );
}

function ShellFallback() {
  return (
    <div className="flex min-h-svh w-full bg-background" aria-busy="true">
      <div className="hidden w-64 shrink-0 flex-col gap-4 border-r border-border bg-sidebar p-4 md:flex">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <div className="mt-4 space-y-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center gap-3 border-b border-border px-4 sm:px-6">
          <Skeleton className="size-10 rounded-md" />
          <Skeleton className="h-4 w-40" />
          <div className="ml-auto flex gap-2">
            <Skeleton className="size-10 rounded-md" />
            <Skeleton className="size-10 rounded-full" />
          </div>
        </div>
        <div className="flex-1 p-4 sm:p-6 lg:p-8">
          <Skeleton className="h-10 w-72 max-w-full" />
          <Skeleton className="mt-4 h-64 w-full rounded-xl" />
        </div>
      </div>
      <span className="sr-only">Loading your workspace</span>
    </div>
  );
}
