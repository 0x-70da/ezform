import { AlertCircle, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  hasInvalidConfigDraft: boolean;
  onSelectQuestion: (questionId: string) => void;
}

/**
 * Live publish-readiness summary for the current builder definition. This
 * mirrors the preview page's server-side check; publishing itself (MVP-16)
 * will reuse the same pure validation.
 */
export function PublishReadinessPanel({
  definition,
  formTitle,
  hasInvalidConfigDraft,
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
          <p role="status" className="flex items-center gap-2 text-sm">
            <CheckCircle aria-hidden="true" className="shrink-0 text-primary" />
            No validation issues found. Publishing arrives in a later milestone.
          </p>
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
