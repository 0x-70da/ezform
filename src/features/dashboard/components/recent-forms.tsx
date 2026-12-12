import Link from "next/link";
import { ArrowRight, FilePlus2 } from "lucide-react";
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
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { FormStatus } from "@/server/db/schema/forms";

export type RecentForm = {
  id: string;
  title: string;
  status: FormStatus;
  updatedAt: Date;
};

export function RecentForms({
  forms,
  canCreateForm,
}: {
  forms: RecentForm[];
  canCreateForm: boolean;
}) {
  return (
    <Card className="self-start">
      <CardHeader>
        <CardTitle>Forms</CardTitle>
        <CardDescription>
          Your most recently updated forms in this workspace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {forms.length > 0 ? (
          <ul className="flex flex-col">
            {forms.map((form) => (
              <li
                key={form.id}
                className="border-b border-border last:border-b-0"
              >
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
                  <Badge
                    variant={
                      form.status === "ARCHIVED" ? "secondary" : "outline"
                    }
                    className="shrink-0 capitalize"
                  >
                    {form.status.toLowerCase()}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty className="border border-dashed border-border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FilePlus2 aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>No forms yet</EmptyTitle>
              <EmptyDescription>
                Create your first form to start building it — preview is
                available as soon as it has questions.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2 border-t border-border pt-4">
        {canCreateForm ? (
          <Link href="/forms" className={buttonVariants()}>
            <FilePlus2 aria-hidden="true" />
            Create form
          </Link>
        ) : null}
        <Link href="/forms" className={buttonVariants({ variant: "outline" })}>
          {forms.length > 0 ? "View all forms" : "Go to forms"}
          <ArrowRight aria-hidden="true" />
        </Link>
      </CardFooter>
    </Card>
  );
}
