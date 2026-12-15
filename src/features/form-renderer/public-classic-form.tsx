"use client";

import { Controller, type UseFormReturn } from "react-hook-form";
import {
  countAnsweredQuestions,
  getThemeBorderRadius,
  isAnswerEmpty,
  type FormAnswers,
  type FormDefinition,
} from "@/lib/form-definition";
import { FormProgress } from "./form-progress";
import { QuestionSection } from "./question-renderer-registry";
import { getSubmitButtonStyle } from "./theme-styles";

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function jumpToQuestion(questionId: string) {
  const control = document.getElementById(`${questionId}-control`);
  if (!control) return;
  control.scrollIntoView({
    behavior: prefersReducedMotion() ? "auto" : "smooth",
    block: "center",
  });
  control.focus();
}

export function PublicClassicForm({
  title,
  description,
  definition,
  form,
  hydrated,
}: {
  title: string;
  description: string | null;
  definition: FormDefinition;
  form: UseFormReturn<FormAnswers>;
  hydrated: boolean;
}) {
  const theme = definition.theme;
  const watched = form.watch();
  const { control } = form;
  const errors = form.formState.errors;
  const submitCount = form.formState.submitCount;

  const total = definition.questions.length;
  const answered = countAnsweredQuestions(definition, watched);
  const showProgress = definition.settings.showProgress && total > 0;
  const anyRequired = definition.questions.some((q) => q.required);
  const invalidQuestions = definition.questions.filter(
    (question) => errors[question.id],
  );
  const showSummary = submitCount > 0 && invalidQuestions.length > 0;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-balance">
          {title}
        </h1>
        {description ? (
          <p className="whitespace-pre-wrap opacity-80">{description}</p>
        ) : null}
        {anyRequired ? (
          <p className="text-sm opacity-70">
            <span aria-hidden="true" className="text-destructive">
              *
            </span>{" "}
            Required
          </p>
        ) : null}
      </header>

      {showProgress ? (
        <div
          className="sticky top-0 z-10 -mx-6 px-6 py-3 sm:-mx-8 sm:px-8"
          style={{ backgroundColor: theme.backgroundColor }}
        >
          {theme.progressStyle === "steps" ? (
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Form progress"
                className="flex flex-wrap gap-1.5"
              >
                {definition.questions.map((question, index) => {
                  const done = !isAnswerEmpty(watched[question.id]);
                  return (
                    <button
                      key={question.id}
                      type="button"
                      aria-label={`Go to question ${index + 1}: ${
                        question.title.trim() || "Untitled question"
                      }${done ? " (answered)" : ""}`}
                      onClick={() => jumpToQuestion(question.id)}
                      className="inline-flex size-9 cursor-pointer items-center justify-center text-sm font-medium"
                      style={{
                        backgroundColor: done
                          ? theme.primaryColor
                          : "transparent",
                        border: `1px solid ${theme.primaryColor}`,
                        borderRadius: getThemeBorderRadius(theme.borderRadius),
                        color: done
                          ? theme.backgroundColor
                          : theme.primaryColor,
                        fontFamily: "inherit",
                        fontSize: "inherit",
                      }}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <FormProgress
              theme={theme}
              value={answered}
              max={total}
              label={`${answered} of ${total} answered`}
              showLabel={theme.progressStyle !== "minimal"}
              thin={theme.progressStyle === "minimal"}
            />
          )}
        </div>
      ) : null}

      {definition.welcomeScreen.enabled ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold text-balance">
            {definition.welcomeScreen.title || "Welcome"}
          </h2>
          {definition.welcomeScreen.description ? (
            <p className="whitespace-pre-wrap opacity-80">
              {definition.welcomeScreen.description}
            </p>
          ) : null}
        </section>
      ) : null}

      {showSummary ? (
        <section
          role="group"
          aria-labelledby="classic-error-summary-heading"
          className="rounded-lg border p-4"
          style={{ borderColor: theme.primaryColor }}
        >
          <h2 id="classic-error-summary-heading" className="font-semibold">
            Please fix {invalidQuestions.length}{" "}
            {invalidQuestions.length === 1 ? "error" : "errors"}
          </h2>
          <ul className="mt-2 flex flex-col gap-1">
            {invalidQuestions.map((question) => (
              <li key={question.id}>
                <button
                  type="button"
                  className="cursor-pointer text-left underline-offset-4 hover:underline"
                  onClick={() => jumpToQuestion(question.id)}
                >
                  {errors[question.id]?.message}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-col">
        {definition.questions.map((question, index) => (
          <div
            key={question.id}
            className={
              index < definition.questions.length - 1
                ? "border-b py-8 first:pt-0 last:pb-0"
                : "py-8 first:pt-0 last:pb-0"
            }
            style={{
              borderColor: `${theme.textColor}1a`,
            }}
          >
            <Controller
              name={question.id}
              control={control}
              render={({ field }) => (
                <QuestionSection
                  question={question}
                  theme={theme}
                  headingLevel={2}
                  mode="interactive"
                  value={field.value}
                  onChange={field.onChange}
                  error={errors[question.id]?.message}
                />
              )}
            />
          </div>
        ))}
      </div>

      <div
        className="sticky bottom-0 -mx-6 border-t px-6 py-4 sm:-mx-8 sm:px-8"
        style={{
          backgroundColor: theme.backgroundColor,
          borderColor: `${theme.textColor}26`,
        }}
      >
        <div className="flex items-center justify-between gap-3">
          {showProgress ? (
            <p className="text-sm opacity-80">
              {answered} of {total} answered
            </p>
          ) : (
            <span />
          )}
          <button
            type="submit"
            style={getSubmitButtonStyle(theme)}
            className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            disabled={!hydrated}
          >
            Submit
          </button>
        </div>
      </div>
    </div>
  );
}
