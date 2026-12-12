import Link from "next/link";
import { ArrowRight, MailPlus, Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { WorkspaceOverview } from "@/server/modules/workspaces/workspace.service";
import {
  formatInvitationCount,
  formatMemberCount,
  formatRole,
  getDashboardVisibility,
} from "../dashboard-access";

export function WorkspaceOverviewCard({
  overview,
}: {
  overview: WorkspaceOverview;
}) {
  const visibility = getDashboardVisibility(overview.role);

  return (
    <Card className="self-start">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>{overview.name}</CardTitle>
            <CardDescription>
              Your active workspace at a glance.
            </CardDescription>
          </div>
          <Badge variant="secondary" className="capitalize">
            {formatRole(overview.role)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-muted/40 p-4">
          <p className="text-xs font-medium text-muted-foreground">Members</p>
          <p className="mt-1 text-2xl font-semibold">
            {formatMemberCount(overview.memberCount)}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-muted/40 p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Pending invitations
          </p>
          <p className="mt-1 text-2xl font-semibold">
            {visibility.canSeePendingInvitations &&
            overview.pendingInvitationCount !== null
              ? formatInvitationCount(overview.pendingInvitationCount)
              : "Restricted"}
          </p>
          {!visibility.canSeePendingInvitations ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Only owners and admins can view invitations.
            </p>
          ) : null}
        </div>
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2 border-t border-border pt-4">
        <Link href={`/workspaces/${overview.id}`} className={buttonVariants()}>
          Open workspace
          <ArrowRight aria-hidden="true" />
        </Link>
        {visibility.canInviteMembers ? (
          <Link
            href={`/workspaces/${overview.id}#invite-member`}
            className={buttonVariants({ variant: "outline" })}
          >
            <MailPlus aria-hidden="true" />
            Invite members
          </Link>
        ) : null}
        {visibility.canManageWorkspaceSettings ? (
          <Link
            href={`/workspaces/${overview.id}#workspace-settings`}
            className={buttonVariants({ variant: "ghost" })}
          >
            <Settings aria-hidden="true" />
            Workspace settings
          </Link>
        ) : null}
      </CardFooter>
    </Card>
  );
}
