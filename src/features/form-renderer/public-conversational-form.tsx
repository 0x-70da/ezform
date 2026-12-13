"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Controller,
  type FieldErrors,
  type UseFormReturn,
} from "react-hook-form";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  usePresence,
  useReducedMotion,
  type Variants,
} from "motion/react";
import {
  getThemeBorderRadius,
  type FormAnswers,
  type FormDefinition,
} from "@/lib/form-definition";
import {
  createConversationalState,
  getConversationalSteps,
  getCurrentStep,
  moveBack,
  moveNext,
} from "./conversational-state";
import { FormProgress } from "./form-progress";
import { QuestionSection } from "./question-renderer-registry";

type Theme = FormDefinition["theme"];

const stepVariants: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: direction >= 0 ? 24 : -24 }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: direction >= 0 ? -24 : 24 }),
};

/**
 * Makes an exiting step inert for assistive technology and pointer input
 * while its exit animation runs. Must be a descendant of the motion
 * element that AnimatePresence keeps mounted for the exit.
 */
function PresenceGate({ children }: { children: ReactNode }) {
  const isPresent = usePresence();
  return (
    <div
      aria-hidden={!isPresent}
      inert={!isPresent}
      style={{ pointerEvents: isPresent ? undefined : "none" }}
    >
      {children}
    </div>
  );
}

function primaryButtonStyle(theme: Theme): CSSProperties {
  return {
    backgroundColor: theme.primaryColor,
    border: `1px solid ${theme.primaryColor}`,
    borderRadius:
      theme.buttonStyle === "pill"
        ? "9999px"
        : getThemeBorderRadius(theme.borderRadius),
    color: theme.backgroundColor,
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: 600,
    padding: "0.625rem 1.5rem",
  };
}

function secondaryButtonStyle(theme: Theme): CSSProperties {
  return {
    backgroundColor: "transparent",
    border: `1px solid ${theme.primaryColor}`,
    borderRadius:
      theme.buttonStyle === "pill"
        ? "9999px"
        : getThemeBorderRadius(theme.borderRadius),
    color: theme.primaryColor,
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: 600,
    padding: "0.625rem 1.5rem",
  };
}

const SINGLE_LINE_INPUT_TYPES = new Set([
  "text",
  "email",
  "url",
  "tel",
  "number",
  "date",
  "search",
]);

export function PublicConversationalForm({
  title,
  description,
  definition,
  form,
  hydrated,
  onValidSubmit,
  onInvalidSubmit,
}: {
  title: string;
  description: string | null;
  definition: FormDefinition;
  form: UseFormReturn<FormAnswers>;
  hydrated: boolean;
  onValidSubmit: () => void;
  onInvalidSubmit: (errors: FieldErrors<FormAnswers>) => void;
}) {
  const theme = definition.theme;
  const steps = useMemo(() => getConversationalSteps(definition), [definition]);
  const [machine, setMachine] = useState(createConversationalState);
  const [advancing, setAdvancing] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const firstRender = useRef(true);
  const shouldReduceMotion = useReducedMotion() ?? false;

  const step = getCurrentStep(machine, steps) ?? steps.at(-1);
  const total = definition.questions.length;
  const isLastStep = machine.stepIndex >= steps.length - 1;

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const current = getCurrentStep(machine, steps);
    if (!current) return;
    const headingId =
      current.kind === "welcome"
        ? "conversational-welcome-heading"
        : `${current.questionId}-title`;
    document.getElementById(headingId)?.focus();
    setAnnouncement(
      current.kind === "welcome"
        ? `Welcome: ${definition.welcomeScreen.title || "Welcome"}`
        : `Question ${current.questionIndex + 1} of ${total}: ${
            definition.questions[current.questionIndex]?.title.trim() ||
            "Untitled question"
          }`,
    );
  }, [machine.stepIndex, steps, definition, total]);

  async function advance() {
    if (advancing || !step) return;
    let valid = true;
    if (step.kind === "question") {
      setAdvancing(true);
      valid = await form.trigger(step.questionId);
      setAdvancing(false);
      if (!valid) {
        document.getElementById(`${step.questionId}-control`)?.focus();
        return;
      }
    }
    if (isLastStep) {
      void form.handleSubmit(onValidSubmit, onInvalidSubmit)();
      return;
    }
    setMachine((current) => moveNext(current, steps));
  }

  function goBack() {
    setMachine((current) =>
      moveBack(current, definition.settings.allowBackNavigation),
    );
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Enter") return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (!SINGLE_LINE_INPUT_TYPES.has(target.type)) return;
    event.preventDefault();
    void advance();
  }

  if (!step) {
    return (
      <div className="flex flex-col gap-3">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            {title}
          </h1>
          {description ? (
            <p className="whitespace-pre-wrap opacity-80">{description}</p>
          ) : null}
        </header>
        <p className="opacity-80">This form has no questions yet.</p>
      </div>
    );
  }

  const progressValue = step.kind === "question" ? step.questionIndex + 1 : 0;

  let stepContent: ReactNode;
  if (step.kind === "welcome") {
    stepContent = (
      <div className="flex flex-col gap-3">
        <h2
          id="conversational-welcome-heading"
          tabIndex={-1}
          className="text-2xl font-semibold text-balance outline-none"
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
  } else {
    const question = definition.questions[step.questionIndex]!;
    stepContent = (
      <Controller
        name={question.id}
        control={form.control}
        render={({ field }) => (
          <QuestionSection
            question={question}
            theme={theme}
            headingLevel={2}
            mode="interactive"
            value={field.value}
            onChange={field.onChange}
            error={form.formState.errors[question.id]?.message}
          />
        )}
      />
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex flex-col gap-6" onKeyDown={onKeyDown}>
        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>

        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            {title}
          </h1>
          {description ? (
            <p className="whitespace-pre-wrap opacity-80">{description}</p>
          ) : null}
        </header>

        {definition.settings.showProgress && total > 0 ? (
          <FormProgress
            theme={theme}
            value={progressValue}
            max={total}
            label={`Question ${progressValue} of ${total}`}
          />
        ) : null}

        {shouldReduceMotion ? (
          stepContent
        ) : (
          <AnimatePresence
            custom={machine.direction}
            initial={false}
            mode="sync"
          >
            <motion.div
              key={step.stepKey}
              custom={machine.direction}
              variants={stepVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              <PresenceGate>{stepContent}</PresenceGate>
            </motion.div>
          </AnimatePresence>
        )}

        <div className="flex items-center justify-between gap-3">
          {definition.settings.allowBackNavigation && machine.stepIndex > 0 ? (
            <button
              type="button"
              style={secondaryButtonStyle(theme)}
              className="cursor-pointer"
              onClick={goBack}
            >
              Back
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            style={primaryButtonStyle(theme)}
            className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
            disabled={!hydrated || advancing}
            onClick={() => void advance()}
          >
            {step.kind === "welcome" ? "Start" : "Continue"}
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
