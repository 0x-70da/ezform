"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import {
  ArrowLeft,
  Eye,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Undo2,
} from "lucide-react";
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
  getThemeContrastIssues,
  questionRegistry,
  type FormDefinition,
  type QuestionType,
} from "@/lib/form-definition";
import { FORM_DEFINITION_LIMITS } from "@/lib/form-definition/constants";
import { saveBuilderDefinitionAction } from "@/app/(dashboard)/forms/actions";
import {
  createBuilderStore,
  getBuilderSnapshot,
  isBuilderDirty,
} from "../builder-store";
import {
  builderRecoveryKey,
  readRecoveryRecord,
  removeRecoveryRecord,
  writeRecoveryRecord,
  type BuilderRecoveryRecord,
} from "../recovery";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SortableQuestion } from "./sortable-question";
import { QuestionConfigEditor } from "./question-config-editor";
import { AppearanceEditor } from "./appearance-editor";
import { PublishReadinessPanel } from "./publish-readiness";

type FormBuilderProps = {
  formId: string;
  userId: string;
  title: string;
  status: "DRAFT" | "PUBLISHED" | "CLOSED" | "ARCHIVED";
  canPublish?: boolean;
  initialDefinition: FormDefinition;
  initialRevision: number;
  editable: boolean;
};

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function FormBuilder({
  formId,
  userId,
  title,
  status,
  initialDefinition,
  initialRevision,
  editable,
  canPublish = false,
}: FormBuilderProps) {
  const [store] = useState(() =>
    createBuilderStore({
      definition: initialDefinition,
      revision: initialRevision,
    }),
  );
  const state = useStore(store);
  const [hasInvalidConfigDraft, setHasInvalidConfigDraft] = useState(false);
  const [recoveryCandidate, setRecoveryCandidate] =
    useState<BuilderRecoveryRecord | null>(null);
  const [recoveryInitialized, setRecoveryInitialized] = useState(false);
  const [recoveryUnavailable, setRecoveryUnavailable] = useState(false);
  const router = useRouter();
  const saveInFlightRef = useRef(false);
  const needsSaveRef = useRef(false);
  const ignoreLeaveGuardRef = useRef(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<
    { kind: "href"; href: string } | { kind: "back" } | null
  >(null);
  const documentDirty = isBuilderDirty(state);
  const hasInvalidThemeDraft =
    getThemeContrastIssues(state.definition.theme).length > 0;
  const dirty = documentDirty || hasInvalidConfigDraft;
  const isPending = state.saveStatus === "saving";
  const canEdit = editable && state.saveStatus !== "conflict";
  const selectedQuestion =
    state.definition.questions.find(
      (question) => question.id === state.selectedQuestionId,
    ) ?? null;
  const canAddQuestion =
    !hasInvalidConfigDraft &&
    state.definition.questions.length <
      FORM_DEFINITION_LIMITS.questionsPerDefinition;
  // Preview renders the last saved definition, so it stays unavailable
  // while the editor holds unsaved or invalid work (save status shows why).
  const previewDisabled =
    editable &&
    (documentDirty ||
      hasInvalidConfigDraft ||
      hasInvalidThemeDraft ||
      isPending ||
      state.saveStatus === "error" ||
      state.saveStatus === "conflict");

  useEffect(() => {
    if (!editable) {
      setRecoveryInitialized(true);
      return;
    }
    const storage = browserStorage();
    if (!storage) {
      setRecoveryUnavailable(true);
      setRecoveryInitialized(true);
      return;
    }
    const key = builderRecoveryKey(userId, formId);
    const candidate = readRecoveryRecord(storage, key, {
      userId,
      formId,
    });
    if (
      candidate &&
      getBuilderSnapshot(candidate.definition) !==
        getBuilderSnapshot(initialDefinition)
    ) {
      setRecoveryCandidate(candidate);
    } else if (candidate) {
      removeRecoveryRecord(storage, key);
    }
    setRecoveryInitialized(true);
  }, [editable, formId, initialDefinition, initialRevision, userId]);

  const needsSave =
    editable &&
    (documentDirty ||
      hasInvalidConfigDraft ||
      hasInvalidThemeDraft ||
      isPending);

  useEffect(() => {
    needsSaveRef.current = needsSave;
  }, [needsSave]);

  async function saveNow() {
    if (saveInFlightRef.current) return;
    const current = store.getState();
    if (
      !isBuilderDirty(current) ||
      getThemeContrastIssues(current.definition.theme).length > 0 ||
      current.saveStatus === "conflict"
    ) {
      return;
    }
    saveInFlightRef.current = true;
    store.getState().markSaving();
    try {
      const result = await saveBuilderDefinitionAction({
        formId,
        definition: current.definition,
        expectedRevision: current.revision,
      });
      if (result.ok) {
        store.getState().markSaved(current.definition, result.revision);
      } else if (result.code === "CONFLICT") {
        store.getState().markConflict(result.message);
      } else {
        store.getState().markError(result.message);
      }
    } catch {
      store
        .getState()
        .markError(
          "Save failed. Your changes are still here; try again when ready.",
        );
    } finally {
      saveInFlightRef.current = false;
    }
  }

  const canSave =
    editable &&
    canEdit &&
    documentDirty &&
    !hasInvalidConfigDraft &&
    !hasInvalidThemeDraft &&
    !isPending &&
    state.saveStatus !== "conflict" &&
    state.saveStatus !== "error";

  // Guard in-app navigation while there are unsaved changes: intercept
  // same-tab link clicks and the browser back button, and ask first.
  useEffect(() => {
    if (!editable) return;
    function onClick(event: MouseEvent) {
      if (
        ignoreLeaveGuardRef.current ||
        !needsSaveRef.current ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank") return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const destination = `${url.pathname}${url.search}${url.hash}`;
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (destination === current) return;
      event.preventDefault();
      setPendingLeave({ kind: "href", href: destination });
      setLeaveDialogOpen(true);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [editable]);

  useEffect(() => {
    if (!needsSave) return;
    window.history.pushState(
      { formflowLeaveGuard: true },
      "",
      window.location.href,
    );
    function onPopState() {
      if (ignoreLeaveGuardRef.current) return;
      window.history.pushState(
        { formflowLeaveGuard: true },
        "",
        window.location.href,
      );
      setPendingLeave({ kind: "back" });
      setLeaveDialogOpen(true);
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [needsSave]);

  function cancelLeave() {
    setPendingLeave(null);
    setLeaveDialogOpen(false);
  }

  function ignoreLeave() {
    ignoreLeaveGuardRef.current = true;
    const pending = pendingLeave;
    setPendingLeave(null);
    setLeaveDialogOpen(false);
    if (pending?.kind === "href") {
      router.push(pending.href);
    } else if (pending?.kind === "back") {
      window.history.back();
    }
  }

  useEffect(() => {
    if (!editable || !recoveryInitialized) return;
    const storage = browserStorage();
    if (!storage) {
      setRecoveryUnavailable(true);
      return;
    }
    const key = builderRecoveryKey(userId, formId);
    const validDirty =
      documentDirty && !hasInvalidConfigDraft && !hasInvalidThemeDraft;
    if (validDirty) {
      const saved = writeRecoveryRecord(storage, key, {
        version: 1,
        userId,
        formId,
        baseRevision: state.revision,
        savedAt: Date.now(),
        definition: state.definition,
      });
      setRecoveryUnavailable(!saved);
    } else if (
      !documentDirty &&
      !hasInvalidConfigDraft &&
      !hasInvalidThemeDraft &&
      state.saveStatus === "clean" &&
      !recoveryCandidate
    ) {
      setRecoveryUnavailable(false);
      removeRecoveryRecord(storage, key);
    }
  }, [
    documentDirty,
    editable,
    formId,
    hasInvalidConfigDraft,
    hasInvalidThemeDraft,
    recoveryCandidate,
    recoveryInitialized,
    state.definition,
    state.revision,
    state.saveStatus,
    userId,
  ]);

  useEffect(() => {
    if (!canEdit || (!documentDirty && !isPending)) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [canEdit, documentDirty, isPending]);

  useEffect(() => {
    if (!canEdit) return;
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.closest('[role="dialog"], [role="menu"]'))
      ) {
        return;
      }
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      if (event.key.toLowerCase() === "z") {
        const history = store.getState();
        if (
          event.shiftKey
            ? history.future.length === 0
            : history.past.length === 0
        )
          return;
        event.preventDefault();
        if (event.shiftKey) history.redo();
        else history.undo();
      } else if (event.key.toLowerCase() === "y") {
        const history = store.getState();
        if (history.future.length === 0) return;
        event.preventDefault();
        history.redo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canEdit, store]);

  function add(type: QuestionType) {
    store.getState().dispatch({ type: "add", questionType: type });
  }

  function restoreRecovery() {
    if (!recoveryCandidate) return;
    store
      .getState()
      .restore(recoveryCandidate.definition, recoveryCandidate.baseRevision);
    setRecoveryCandidate(null);
  }

  function discardRecovery() {
    const storage = browserStorage();
    if (storage)
      removeRecoveryRecord(storage, builderRecoveryKey(userId, formId));
    setRecoveryCandidate(null);
  }

  const saveStatusText = hasInvalidConfigDraft
    ? "Fix invalid answer settings before saving"
    : hasInvalidThemeDraft
      ? "Fix theme contrast before saving"
      : state.saveStatus === "saving"
        ? "Saving…"
        : state.saveStatus === "error"
          ? "Save failed"
          : state.saveStatus === "conflict"
            ? "Newer server version detected"
            : dirty
              ? "Unsaved changes"
              : "All changes saved";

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
            {saveStatusText}
          </p>
          {editable ? (
            <Button
              type="button"
              onClick={() => void saveNow()}
              disabled={!canSave}
              title={
                canSave
                  ? undefined
                  : "Save is available when there are valid unsaved changes"
              }
            >
              <Save data-icon="inline-start" aria-hidden="true" />
              {isPending ? "Saving…" : "Save"}
            </Button>
          ) : null}
          {previewDisabled ? (
            <Button
              type="button"
              variant="outline"
              disabled
              title="Preview shows the last saved version — save your changes first"
            >
              <Eye data-icon="inline-start" aria-hidden="true" />
              Preview
            </Button>
          ) : (
            <Link
              href={`/forms/${formId}/preview`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Eye data-icon="inline-start" aria-hidden="true" />
              Preview
            </Link>
          )}
          {editable ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => store.getState().undo()}
                disabled={
                  !canEdit || state.past.length === 0 || hasInvalidConfigDraft
                }
                aria-label="Undo last edit"
                title="Undo (Ctrl/Cmd+Z)"
              >
                <Undo2 data-icon="inline-start" aria-hidden="true" />
                Undo
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => store.getState().redo()}
                disabled={
                  !canEdit || state.future.length === 0 || hasInvalidConfigDraft
                }
                aria-label="Redo last edit"
                title="Redo (Ctrl/Cmd+Shift+Z)"
              >
                <Redo2 data-icon="inline-start" aria-hidden="true" />
                Redo
              </Button>
              {state.saveStatus === "error" ? (
                <Button
                  type="button"
                  onClick={() => {
                    store.getState().resumeSave();
                    void saveNow();
                  }}
                  disabled={
                    !dirty ||
                    hasInvalidConfigDraft ||
                    hasInvalidThemeDraft ||
                    isPending
                  }
                >
                  <RotateCcw data-icon="inline-start" aria-hidden="true" />
                  Retry save
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      {state.saveError ? (
        <div
          className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
          role="alert"
        >
          <p>{state.saveError}</p>
          {state.saveStatus === "conflict" ? (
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
      {recoveryUnavailable ? (
        <p role="status" className="text-sm text-muted-foreground">
          Browser recovery is unavailable. Keep this page open until all changes
          are saved.
        </p>
      ) : null}
      {recoveryCandidate ? (
        <section
          className="grid gap-3 rounded-lg border border-border bg-muted/40 p-4 sm:flex sm:items-center sm:justify-between"
          aria-labelledby="recovery-title"
          role="status"
        >
          <div>
            <h2 id="recovery-title" className="font-medium">
              A local draft for {title} is available
            </h2>
            <p className="text-sm text-muted-foreground">
              {recoveryCandidate.baseRevision === initialRevision
                ? "Restore the last valid changes saved in this browser, or discard them."
                : "This draft is based on an older server revision. Restoring it will run the normal conflict check before anything can be saved."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={restoreRecovery}>
              Restore local draft
            </Button>
            <Button type="button" variant="outline" onClick={discardRecovery}>
              Discard local draft
            </Button>
          </div>
        </section>
      ) : null}
      {!editable ? (
        <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
          You have read-only access to this form structure.
        </p>
      ) : null}

      <PublishReadinessPanel
        definition={state.definition}
        formTitle={title}
        formId={formId}
        hasInvalidConfigDraft={hasInvalidConfigDraft}
        canPublish={canPublish}
        canPublishNow={
          canPublish &&
          !documentDirty &&
          !hasInvalidConfigDraft &&
          !hasInvalidThemeDraft &&
          !isPending &&
          state.saveStatus !== "error" &&
          state.saveStatus !== "conflict"
        }
        status={status}
        onSelectQuestion={(questionId) =>
          store.getState().dispatch({ type: "select", questionId })
        }
      />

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
                  disabled={!canEdit || !canAddQuestion}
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
                  if (event.canceled || !canEdit || hasInvalidConfigDraft)
                    return;
                  const source = event.operation.source;
                  if (!isSortable(source)) return;
                  store.getState().dispatch({
                    type: "move",
                    fromIndex: source.initialIndex,
                    toIndex: source.index,
                  });
                }}
              >
                <ol className="grid gap-3" aria-label="Form questions">
                  {state.definition.questions.map((question, index) => (
                    <SortableQuestion
                      key={question.id}
                      question={question}
                      index={index}
                      selected={question.id === state.selectedQuestionId}
                      disabled={!canEdit || hasInvalidConfigDraft}
                      canDuplicate={canAddQuestion}
                      onSelect={() =>
                        store
                          .getState()
                          .dispatch({ type: "select", questionId: question.id })
                      }
                      onDuplicate={() => {
                        store.getState().dispatch({
                          type: "duplicate",
                          questionId: question.id,
                        });
                      }}
                      onDelete={() => {
                        store.getState().dispatch({
                          type: "remove",
                          questionId: question.id,
                        });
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
                    disabled={!canEdit}
                    onChange={(event) => {
                      store.getState().dispatch(
                        {
                          type: "update",
                          questionId: selectedQuestion.id,
                          content: { title: event.currentTarget.value },
                        },
                        `question:${selectedQuestion.id}:title`,
                      );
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
                    disabled={!canEdit}
                    onChange={(event) => {
                      store.getState().dispatch(
                        {
                          type: "update",
                          questionId: selectedQuestion.id,
                          content: { description: event.currentTarget.value },
                        },
                        `question:${selectedQuestion.id}:description`,
                      );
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
                    disabled={!canEdit}
                    onChange={(event) => {
                      store.getState().dispatch({
                        type: "update",
                        questionId: selectedQuestion.id,
                        content: { required: event.currentTarget.checked },
                      });
                    }}
                    className="size-4 accent-primary"
                  />
                  Required question
                </label>
                <QuestionConfigEditor
                  key={selectedQuestion.id}
                  question={selectedQuestion}
                  disabled={!canEdit}
                  onConfigChange={(config, editGroupKey) => {
                    store.getState().dispatch(
                      {
                        type: "updateConfig",
                        questionId: selectedQuestion.id,
                        config,
                      },
                      editGroupKey,
                    );
                  }}
                  onValidityChange={(invalid) => {
                    setHasInvalidConfigDraft(invalid);
                  }}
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

      <AppearanceEditor
        definition={state.definition}
        disabled={!canEdit}
        onThemeChange={(theme, groupKey) =>
          store.getState().dispatch({ type: "updateTheme", theme }, groupKey)
        }
        onPresetApply={(preset) =>
          store.getState().dispatch({ type: "applyPreset", preset })
        }
      />

      <AlertDialog
        open={leaveDialogOpen}
        onOpenChange={(open) => {
          if (!open) cancelLeave();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved changes in this form builder. Leaving now will
              not save them to the server. A browser-local draft may still be
              available to restore when you return.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={cancelLeave}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={ignoreLeave}>
              Ignore
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
