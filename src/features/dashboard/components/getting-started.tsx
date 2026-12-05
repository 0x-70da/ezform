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
          Form creation is the next milestone. This area will stay empty until
          real forms exist.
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
              Building, publishing, and collecting responses arrives in the next
              MVP. Nothing here is simulated.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2 border-t border-border pt-4">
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
