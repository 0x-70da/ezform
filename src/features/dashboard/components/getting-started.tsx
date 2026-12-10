import Link from "next/link";
import { FilePlus2, UserRound, UsersRound } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export function GettingStarted({
  canCreateWorkspace,
}: {
  canCreateWorkspace: boolean;
}) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Forms</CardTitle>
        <CardDescription>
          Create and manage forms for your active workspace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Empty className="border border-dashed border-border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FilePlus2 aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No forms yet</EmptyTitle>
            <EmptyDescription>
              Drafts store a validated form structure. The visual builder,
              publishing, and responses arrive in later milestones.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2 border-t border-border pt-4">
        <Link href="/forms" className={buttonVariants({ variant: "default" })}>
          <FilePlus2 aria-hidden="true" />
          Manage forms
        </Link>
        <Link
          href="/workspaces"
          className={buttonVariants({ variant: "outline" })}
        >
          <UsersRound aria-hidden="true" />
          {canCreateWorkspace
            ? "Manage or create workspaces"
            : "Manage workspaces"}
        </Link>
        <Link href="/account" className={buttonVariants({ variant: "ghost" })}>
          <UserRound aria-hidden="true" />
          Account settings
        </Link>
      </CardFooter>
    </Card>
  );
}
