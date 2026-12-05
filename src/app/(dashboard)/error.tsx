"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard error boundary caught an error.", {
      digest: error.digest,
      name: error.name,
    });
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-2xl py-8">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="size-5 text-destructive"
              aria-hidden="true"
            />
            <CardTitle>Something went wrong</CardTitle>
          </div>
          <CardDescription>
            This page could not be loaded. Try again. If the problem continues,
            return to the dashboard or contact your workspace owner.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No stack trace or internal detail is shown here.
          </p>
        </CardContent>
        <CardFooter className="gap-2 border-t border-border pt-4">
          <Button onClick={reset}>Try again</Button>
          <Button
            variant="outline"
            onClick={() => window.location.assign("/dashboard")}
          >
            Back to dashboard
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
