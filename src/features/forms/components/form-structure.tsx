import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getQuestionTypeDefinition,
  type FormDefinition,
} from "@/lib/form-definition";

type FormStructureProps =
  { state: "ready"; definition: FormDefinition } | { state: "unavailable" };

export type { FormStructureProps };

const layoutLabels: Record<FormDefinition["settings"]["layout"], string> = {
  conversational: "Conversational",
  classic: "Classic",
};

export function FormStructure(props: FormStructureProps) {
  if (props.state === "unavailable") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Structure</CardTitle>
          <CardDescription>
            The stored draft definition could not be validated.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert variant="destructive">
            <AlertTitle>Structure unavailable</AlertTitle>
            <AlertDescription>
              This form&apos;s structure could not be loaded.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const { definition } = props;
  const questionCount = definition.questions.length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Structure</CardTitle>
        <CardDescription>
          {layoutLabels[definition.settings.layout]} layout ·{" "}
          {questionCount === 1 ? "1 question" : `${questionCount} questions`}.
          Stored as a validated draft definition; editing arrives in a later
          milestone.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {questionCount > 0 ? (
          <ol className="grid gap-3">
            {definition.questions.map((question, index) => {
              const typeDefinition = getQuestionTypeDefinition(question.type);
              return (
                <li
                  key={question.id}
                  className="flex min-w-0 items-start gap-3 rounded-lg border border-border p-3"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 w-6 shrink-0 text-sm text-muted-foreground tabular-nums"
                  >
                    {index + 1}.
                  </span>
                  <div className="min-w-0">
                    <p className="break-words font-medium">
                      {question.title || "Untitled question"}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {typeDefinition.displayName}
                      {question.required ? " · Required" : ""}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">
            No questions yet. The visual builder arrives in MVP-08.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
