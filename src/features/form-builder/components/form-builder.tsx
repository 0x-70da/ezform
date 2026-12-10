"use client";

import Link from "next/link";
import { useReducer, useState, useTransition } from "react";
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import { ArrowLeft, Check, Plus, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getQuestionTypeDefinition,
  questionRegistry,
  type FormDefinition,
  type QuestionType,
} from "@/lib/form-definition";
import { FORM_DEFINITION_LIMITS } from "@/lib/form-definition/constants";
import {
  saveBuilderDefinitionAction,
  type SaveBuilderDefinitionResult,
} from "@/app/(dashboard)/forms/actions";
import { builderReducer } from "../builder-state";
import { SortableQuestion } from "./sortable-question";
import { QuestionConfigEditor } from "./question-config-editor";

type FormBuilderProps = {
  formId: string;
  title: string;
  status: "DRAFT" | "ARCHIVED";
  initialDefinition: FormDefinition;
  initialRevision: number;
  editable: boolean;
};

export function FormBuilder({
  formId,
  title,
  status,
  initialDefinition,
  initialRevision,
  editable,
}: FormBuilderProps) {
  const [state, dispatch] = useReducer(builderReducer, {
    definition: initialDefinition,
    selectedQuestionId: initialDefinition.questions[0]?.id ?? null,
  });
  const [revision, setRevision] = useState(initialRevision);
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    JSON.stringify(initialDefinition),
  );
  const [saveError, setSaveError] = useState<
    Extract<SaveBuilderDefinitionResult, { ok: false }> | undefined
  >();
  const [saveNotice, setSaveNotice] = useState("");
  const [hasInvalidConfigDraft, setHasInvalidConfigDraft] = useState(false);
  const [isPending, startTransition] = useTransition();
  const dirty =
    JSON.stringify(state.definition) !== savedSnapshot || hasInvalidConfigDraft;
  const selectedQuestion =
    state.definition.questions.find(
      (question) => question.id === state.selectedQuestionId,
    ) ?? null;
  const canAddQuestion =
    !hasInvalidConfigDraft &&
    state.definition.questions.length <
      FORM_DEFINITION_LIMITS.questionsPerDefinition;

  function add(type: QuestionType) {
    dispatch({ type: "add", questionType: type });
    setSaveError(undefined);
    setSaveNotice("");
  }

  function save() {
    if (!editable || !dirty || isPending || hasInvalidConfigDraft) return;
    const definition = state.definition;
    setSaveError(undefined);
    setSaveNotice("");
    startTransition(async () => {
      const result = await saveBuilderDefinitionAction({
        formId,
        expectedRevision: revision,
        definition,
      });
      if (!result.ok) {
        setSaveError(result);
        return;
      }
      setRevision(result.revision);
      setSavedSnapshot(JSON.stringify(definition));
      setSaveNotice(`Changes saved. Revision ${result.revision}.`);
    });
  }

  return (
    <main className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            href={`/forms/${formId}`}
            className={buttonVariants({
              variant: "link",
              className: "mb-2 h-auto px-0",
            })}
          >
            <ArrowLeft data-icon="inline-start" aria-hidden="true" />
            Form details
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="break-words text-3xl font-semibold tracking-tight">
              {title}
            </h1>
            <Badge variant={status === "ARCHIVED" ? "secondary" : "outline"}>
              {status.toLowerCase()}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Build the question structure for this form.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p
            aria-live="polite"
            role="status"
            className="text-sm text-muted-foreground"
            data-testid="builder-save-state"
          >
            {isPending
              ? "Saving…"
              : dirty
                ? "Unsaved changes"
                : saveNotice || "All changes saved"}
          </p>
          {editable ? (
            <Button
              type="button"
              onClick={save}
              disabled={!dirty || isPending || hasInvalidConfigDraft}
              aria-busy={isPending}
            >
              {isPending ? (
                "Saving…"
              ) : dirty ? (
                <>
                  <Save data-icon="inline-start" aria-hidden="true" />
                  Save changes
                </>
              ) : (
                <>
                  <Check data-icon="inline-start" aria-hidden="true" />
                  Saved
                </>
              )}
            </Button>
          ) : null}
        </div>
      </header>

      {saveError ? (
        <div
          className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
          role="alert"
        >
          <p>{saveError.message}</p>
          {saveError.code === "CONFLICT" ? (
            <Button
              type="button"
              variant="outline"
              className="mt-3"
              onClick={() => window.location.reload()}
            >
              Reload latest version
            </Button>
          ) : null}
        </div>
      ) : null}
      {!editable ? (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
          You have read-only access to this form structure.
        </p>
      ) : null}

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(220px,0.8fr)_minmax(320px,1.4fr)_minmax(260px,1fr)]">
        {editable ? (
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Question types</h2>
              </CardTitle>
              <CardDescription>
                Add a question to the end of the form.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid max-h-[70vh] gap-2 overflow-y-auto">
              {questionRegistry.map((entry) => (
                <Button
                  key={entry.type}
                  type="button"
                  variant="outline"
                  className="h-auto min-h-12 justify-start whitespace-normal py-2 text-left"
                  disabled={!canAddQuestion || isPending}
                  onClick={() => add(entry.type)}
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 font-medium">
                      <Plus aria-hidden="true" />
                      {entry.displayName}
                    </span>
                    <span className="mt-1 block pl-6 text-xs font-normal text-muted-foreground">
                      {entry.description}
                    </span>
                  </span>
                </Button>
              ))}
              {!canAddQuestion ? (
                <p className="text-xs text-muted-foreground">
                  This form has reached the{" "}
                  {FORM_DEFINITION_LIMITS.questionsPerDefinition}-question
                  limit.
                </p>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>
              <h2>Form questions</h2>
            </CardTitle>
            <CardDescription>
              {state.definition.questions.length} of{" "}
              {FORM_DEFINITION_LIMITS.questionsPerDefinition} questions
              {editable
                ? " · Drag to reorder, or use the keyboard handle."
                : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {state.definition.questions.length > 0 ? (
              <DragDropProvider
                onDragEnd={(event) => {
                  if (
                    event.canceled ||
                    !editable ||
                    isPending ||
                    hasInvalidConfigDraft
                  )
                    return;
                  const source = event.operation.source;
                  if (!isSortable(source)) return;
                  dispatch({
                    type: "move",
                    fromIndex: source.initialIndex,
                    toIndex: source.index,
                  });
                  setSaveError(undefined);
                  setSaveNotice("");
                }}
              >
                <ol className="grid gap-3" aria-label="Form questions">
                  {state.definition.questions.map((question, index) => (
                    <SortableQuestion
                      key={question.id}
                      question={question}
                      index={index}
                      selected={question.id === state.selectedQuestionId}
                      disabled={!editable || isPending || hasInvalidConfigDraft}
                      canDuplicate={canAddQuestion}
                      onSelect={() =>
                        dispatch({ type: "select", questionId: question.id })
                      }
                      onDuplicate={() => {
                        dispatch({
                          type: "duplicate",
                          questionId: question.id,
                        });
                        setSaveError(undefined);
                        setSaveNotice("");
                      }}
                      onDelete={() => {
                        dispatch({ type: "remove", questionId: question.id });
                        setSaveError(undefined);
                        setSaveNotice("");
                      }}
                    />
                  ))}
                </ol>
              </DragDropProvider>
            ) : (
              <div className="rounded-xl border border-dashed border-border p-8 text-center">
                <h2 className="font-medium">No questions yet</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {editable
                    ? "Add a question from the question types list to start building."
                    : "This form does not have any questions yet."}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>
              <h2>Question content</h2>
            </CardTitle>
            <CardDescription>
              Edit shared question content and type-specific answer settings.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {selectedQuestion ? (
              <div className="grid gap-5">
                <p className="rounded-md bg-muted px-3 py-2 text-sm">
                  {getQuestionTypeDefinition(selectedQuestion.type).displayName}
                  {"options" in selectedQuestion.config
                    ? ` · ${selectedQuestion.config.options.length} options`
                    : ""}
                </p>
                <div className="grid gap-2">
                  <Label htmlFor="question-title">Question title</Label>
                  <Input
                    id="question-title"
                    name="question-title"
                    value={selectedQuestion.title}
                    maxLength={300}
                    autoComplete="off"
                    disabled={!editable || isPending}
                    onChange={(event) => {
                      dispatch({
                        type: "update",
                        questionId: selectedQuestion.id,
                        content: { title: event.currentTarget.value },
                      });
                      setSaveError(undefined);
                      setSaveNotice("");
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    {selectedQuestion.title.length}/300 characters
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="question-description">Description</Label>
                  <textarea
                    id="question-description"
                    name="question-description"
                    value={selectedQuestion.description}
                    maxLength={2_000}
                    rows={4}
                    disabled={!editable || isPending}
                    onChange={(event) => {
                      dispatch({
                        type: "update",
                        questionId: selectedQuestion.id,
                        content: { description: event.currentTarget.value },
                      });
                      setSaveError(undefined);
                      setSaveNotice("");
                    }}
                    className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <p className="text-xs text-muted-foreground">
                    {selectedQuestion.description.length}/2,000 characters
                  </p>
                </div>
                <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border px-3 text-sm font-medium">
                  <input
                    type="checkbox"
                    name="required"
                    checked={selectedQuestion.required}
                    disabled={!editable || isPending}
                    onChange={(event) => {
                      dispatch({
                        type: "update",
                        questionId: selectedQuestion.id,
                        content: { required: event.currentTarget.checked },
                      });
                      setSaveError(undefined);
                      setSaveNotice("");
                    }}
                    className="size-4 accent-primary"
                  />
                  Required question
                </label>
                <QuestionConfigEditor
                  key={selectedQuestion.id}
                  question={selectedQuestion}
                  disabled={!editable || isPending}
                  onConfigChange={(config) => {
                    dispatch({
                      type: "updateConfig",
                      questionId: selectedQuestion.id,
                      config,
                    });
                    setSaveError(undefined);
                    setSaveNotice("");
                  }}
                  onValidityChange={setHasInvalidConfigDraft}
                />
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
                Select a question to edit its content.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
