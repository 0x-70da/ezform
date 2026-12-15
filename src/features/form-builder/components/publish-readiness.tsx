import { AlertCircle, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publishFormAction } from "@/app/(dashboard)/forms/actions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  validateForPublishing,
  type FormDefinition,
} from "@/lib/form-definition";

interface PublishReadinessPanelProps {
  definition: FormDefinition;
  formTitle: string;
  formId: string;
  hasInvalidConfigDraft: boolean;
  canPublish: boolean;
  canPublishNow: boolean;
  status: "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED";
  onSelectQuestion: (questionId: string) => void;
}

/**
 * Live publish-readiness summary for the current builder definition. Uses
 * the same pure validation as the server-side publish gate (MVP-16).
 */
export function PublishReadinessPanel({
  definition,
  formTitle,
  formId,
  hasInvalidConfigDraft,
  canPublish,
  canPublishNow,
  status,
  onSelectQuestion,
}: PublishReadinessPanelProps) {
  const readiness = validateForPublishing(definition, { title: formTitle });
  const issueCount = readiness.issues.length + (hasInvalidConfigDraft ? 1 : 0);
  const ready = issueCount === 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Publish readiness</h2>
        </CardTitle>
        <CardDescription>
          {ready
            ? "This draft passes the checks required before publishing."
            : `${issueCount} ${issueCount === 1 ? "thing needs" : "things need"} fixing before this form can be published.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {ready ? (
          <div className="grid gap-3">
            <p role="status" className="flex items-center gap-2 text-sm">
              <CheckCircle
                aria-hidden="true"
                className="shrink-0 text-primary"
              />
              No validation issues found.
            </p>
            {canPublish ? (
              <form
                action={publishFormAction}
                className="flex flex-wrap items-center gap-3"
              >
                <input type="hidden" name="formId" value={formId} />
                <Button
                  type="submit"
                  disabled={!canPublishNow}
                  title={
                    canPublishNow
                      ? undefined
                      : "Save your changes before publishing"
                  }
                >
                  {status === "PUBLISHED"
                    ? "Publish new version"
                    : "Publish form"}
                </Button>
                {!canPublishNow ? (
                  <span className="text-sm text-muted-foreground">
                    Save your changes first — publishing uses the saved draft.
                  </span>
                ) : null}
              </form>
            ) : (
              <p className="text-sm text-muted-foreground">
                Only workspace owners and admins can publish this form.
              </p>
            )}
          </div>
        ) : (
          <ul className="grid gap-2">
            {hasInvalidConfigDraft ? (
              <li className="flex flex-wrap items-center gap-2 text-sm">
                <AlertCircle
                  aria-hidden="true"
                  className="shrink-0 text-destructive"
                />
                <span>
                  Invalid answer settings need correcting first — they are not
                  counted below until they are fixed.
                </span>
              </li>
            ) : null}
            {readiness.issues.map((issue, index) => (
              <li
                key={`${issue.code}-${issue.questionId ?? "form"}-${index}`}
                className="flex flex-wrap items-center gap-2 text-sm"
              >
                <AlertCircle
                  aria-hidden="true"
                  className="shrink-0 text-destructive"
                />
                <span>{issue.message}</span>
                {issue.questionId ? (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto px-0"
                    onClick={() => onSelectQuestion(issue.questionId!)}
                  >
                    Go to question
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
