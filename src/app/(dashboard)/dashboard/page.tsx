import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { RecentForms } from "@/features/dashboard/components/recent-forms";
import { WelcomeHeader } from "@/features/dashboard/components/welcome-header";
import { WorkspaceOverviewCard } from "@/features/dashboard/components/workspace-overview";
import { requireSession } from "@/server/auth/session";
import { canManageForm } from "@/server/modules/forms/forms-policy";
import { listForms } from "@/server/modules/forms/forms.service";
import { getWorkspaceContext } from "@/server/modules/workspaces/workspace-context";
import { getWorkspaceOverview } from "@/server/modules/workspaces/workspace.service";

export const instant = false;

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  const session = await requireSession();
  const { active } = await getWorkspaceContext(session.user.id);
  const overview = await getWorkspaceOverview(session.user.id, active.id);
  const recentForms = await listForms(session.user.id, active.id, {
    query: "",
    status: "active",
    page: 1,
  });

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <WelcomeHeader name={session.user.name} workspaceName={overview.name} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <RecentForms
          forms={recentForms.forms.slice(0, 5)}
          canCreateForm={canManageForm(overview.role, "create")}
        />
        <WorkspaceOverviewCard overview={overview} />
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div
      className="mx-auto flex w-full max-w-5xl flex-col gap-6"
      aria-busy="true"
    >
      <div className="space-y-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
      <span className="sr-only">Loading dashboard</span>
    </div>
  );
}
