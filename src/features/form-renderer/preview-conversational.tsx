"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  getThemeBorderRadius,
  type FormDefinition,
} from "@/lib/form-definition";
import { PreviewQuestion } from "./question-renderer-registry";

type Step =
  | { kind: "welcome" }
  | { kind: "question"; index: number }
  | { kind: "thank-you" };

/**
 * Deliberately simple preview step-through: no animation, validation, or
 * answer state. The public conversational renderer (MVP-14) replaces this
 * navigation; the question registry above is what carries over.
 */
export function PreviewConversational({
  definition,
}: {
  definition: FormDefinition;
}) {
  const theme = definition.theme;
  const steps = useMemo<Step[]>(() => {
    const result: Step[] = [];
    if (definition.welcomeScreen.enabled) result.push({ kind: "welcome" });
    definition.questions.forEach((_, index) =>
      result.push({ kind: "question", index }),
    );
    result.push({ kind: "thank-you" });
    return result;
  }, [definition.questions, definition.welcomeScreen.enabled]);

  const [stepIndex, setStepIndex] = useState(0);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const mounted = useRef(false);
  const step = steps[stepIndex] ?? steps[steps.length - 1]!;
  const questionStepNumber = step.kind === "question" ? step.index + 1 : null;
  const questionTotal = definition.questions.length;

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    headingRef.current?.focus();
  }, [stepIndex]);

  let content: ReactNode;
  if (step.kind === "welcome") {
    content = (
      <div className="flex flex-col gap-3">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold outline-none"
        >
          {definition.welcomeScreen.title || "Welcome"}
        </h2>
        {definition.welcomeScreen.description ? (
          <p className="whitespace-pre-wrap opacity-80">
            {definition.welcomeScreen.description}
          </p>
        ) : null}
      </div>
    );
  } else if (step.kind === "question") {
    const question = definition.questions[step.index]!;
    content = (
      <div ref={headingRef} tabIndex={-1} className="outline-none">
        <PreviewQuestion question={question} theme={theme} headingLevel={2} />
      </div>
    );
  } else {
    content = (
      <div className="flex flex-col gap-3">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold outline-none"
        >
          {definition.thankYouScreen.title || "Thank you"}
        </h2>
        {definition.thankYouScreen.description ? (
          <p className="whitespace-pre-wrap opacity-80">
            {definition.thankYouScreen.description}
          </p>
        ) : null}
      </div>
    );
  }

  const primaryButtonStyle = {
    backgroundColor: theme.primaryColor,
    border: `1px solid ${theme.primaryColor}`,
    borderRadius:
      theme.buttonStyle === "pill"
        ? "9999px"
        : getThemeBorderRadius(theme.borderRadius),
    color: theme.backgroundColor,
    fontFamily: "inherit",
    fontSize: "inherit",
    padding: "0.5rem 1.25rem",
  } as const;
  const secondaryButtonStyle = {
    backgroundColor: "transparent",
    border: `1px solid ${theme.primaryColor}`,
    borderRadius:
      theme.buttonStyle === "pill"
        ? "9999px"
        : getThemeBorderRadius(theme.borderRadius),
    color: theme.primaryColor,
    fontFamily: "inherit",
    fontSize: "inherit",
    padding: "0.5rem 1.25rem",
  } as const;

  return (
    <div className="flex flex-col gap-6">
      {definition.settings.showProgress && questionTotal > 0 ? (
        <div className="flex flex-col gap-2">
          <div
            role="progressbar"
            aria-label="Preview progress"
            aria-valuemin={0}
            aria-valuemax={questionTotal}
            aria-valuenow={
              step.kind === "question"
                ? step.index + 1
                : step.kind === "thank-you"
                  ? questionTotal
                  : 0
            }
            className="h-2 w-full overflow-hidden"
            style={{
              backgroundColor: `${theme.textColor}26`,
              borderRadius: getThemeBorderRadius(theme.borderRadius),
            }}
          >
            <div
              className="h-full transition-[width]"
              style={{
                backgroundColor: theme.primaryColor,
                borderRadius: getThemeBorderRadius(theme.borderRadius),
                width: `${
                  step.kind === "question"
                    ? ((step.index + 1) / questionTotal) * 100
                    : step.kind === "thank-you"
                      ? 100
                      : 0
                }%`,
              }}
            />
          </div>
          <p className="text-sm opacity-80">
            {step.kind === "thank-you"
              ? "Complete"
              : `Question ${questionStepNumber ?? 0} of ${questionTotal}`}
          </p>
        </div>
      ) : null}

      {content}

      <div className="flex items-center justify-between gap-3">
        {definition.settings.allowBackNavigation && stepIndex > 0 ? (
          <button
            type="button"
            style={secondaryButtonStyle}
            onClick={() => setStepIndex((value) => Math.max(0, value - 1))}
          >
            Back
          </button>
        ) : (
          <span />
        )}
        {step.kind !== "thank-you" ? (
          <button
            type="button"
            style={primaryButtonStyle}
            onClick={() =>
              setStepIndex((value) => Math.min(steps.length - 1, value + 1))
            }
          >
            {step.kind === "welcome" ? "Start" : "Continue"}
          </button>
        ) : (
          <span className="text-sm opacity-70">
            End of preview — nothing was submitted.
          </span>
        )}
      </div>
    </div>
  );
}
