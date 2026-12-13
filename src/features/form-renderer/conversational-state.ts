import type { FormDefinition } from "@/lib/form-definition";

export type ConversationalStep =
  | { kind: "welcome"; stepKey: "welcome" }
  | {
      kind: "question";
      stepKey: string;
      questionId: string;
      questionIndex: number;
    };

export type ConversationalDirection = 1 | -1 | 0;

export type ConversationalState = {
  stepIndex: number;
  direction: ConversationalDirection;
};

/**
 * Derives the linear step list for a definition: the welcome screen first
 * (when enabled), then questions in definition order. The thank-you screen
 * is not a step — the shell submits on the final question and the parent
 * swaps to the thank-you view, exactly like the stacked renderer.
 */
export function getConversationalSteps(
  definition: FormDefinition,
): ConversationalStep[] {
  const steps: ConversationalStep[] = [];
  if (definition.welcomeScreen.enabled) {
    steps.push({ kind: "welcome", stepKey: "welcome" });
  }
  definition.questions.forEach((question, questionIndex) => {
    steps.push({
      kind: "question",
      stepKey: question.id,
      questionId: question.id,
      questionIndex,
    });
  });
  return steps;
}

export function createConversationalState(): ConversationalState {
  return { stepIndex: 0, direction: 0 };
}

export function getCurrentStep(
  state: ConversationalState,
  steps: readonly ConversationalStep[],
): ConversationalStep | undefined {
  return steps[state.stepIndex];
}

/** Advances one step; stays put (same reference) at the last step. */
export function moveNext(
  state: ConversationalState,
  steps: readonly ConversationalStep[],
): ConversationalState {
  if (state.stepIndex >= steps.length - 1) return state;
  return { stepIndex: state.stepIndex + 1, direction: 1 };
}

/**
 * Moves back one step. Rejected (same reference) when back navigation is
 * disabled by policy or already at the first step.
 */
export function moveBack(
  state: ConversationalState,
  allowBackNavigation: boolean,
): ConversationalState {
  if (!allowBackNavigation || state.stepIndex <= 0) return state;
  return { stepIndex: state.stepIndex - 1, direction: -1 };
}
