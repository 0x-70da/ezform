import { describe, expect, it } from "vitest";
import {
  createEmptyFormDefinition,
  createQuestion,
  formDefinitionSchema,
  type FormDefinition,
} from "@/lib/form-definition";
import {
  createConversationalState,
  getConversationalSteps,
  getCurrentStep,
  moveBack,
  moveNext,
} from "./conversational-state";

function definitionWith(
  questionTypes: ("SHORT_TEXT" | "EMAIL" | "YES_NO")[],
  welcomeEnabled: boolean,
): FormDefinition {
  return formDefinitionSchema.parse({
    ...createEmptyFormDefinition(),
    welcomeScreen: {
      enabled: welcomeEnabled,
      title: welcomeEnabled ? "Welcome" : "",
      description: "",
    },
    questions: questionTypes.map((type) => ({
      ...createQuestion(type),
      title: type,
    })),
  });
}

describe("conversational steps", () => {
  it("derives welcome then questions in definition order", () => {
    const definition = definitionWith(["SHORT_TEXT", "EMAIL"], true);
    const steps = getConversationalSteps(definition);
    expect(steps.map((step) => step.stepKey)).toEqual([
      "welcome",
      definition.questions[0]!.id,
      definition.questions[1]!.id,
    ]);
    expect(steps[1]).toMatchObject({
      kind: "question",
      questionIndex: 0,
      questionId: definition.questions[0]!.id,
    });
  });

  it("omits the welcome step when disabled", () => {
    const definition = definitionWith(["YES_NO"], false);
    const steps = getConversationalSteps(definition);
    expect(steps).toHaveLength(1);
    expect(steps[0]?.kind).toBe("question");
  });

  it("returns no steps for an empty definition without welcome", () => {
    expect(getConversationalSteps(createEmptyFormDefinition())).toEqual([]);
  });
});

describe("conversational navigation machine", () => {
  it("advances with direction 1 and clamps at the last step", () => {
    const definition = definitionWith(["SHORT_TEXT", "EMAIL"], true);
    const steps = getConversationalSteps(definition);
    let state = createConversationalState();
    expect(getCurrentStep(state, steps)?.kind).toBe("welcome");

    state = moveNext(state, steps);
    expect(state).toEqual({ stepIndex: 1, direction: 1 });
    expect(getCurrentStep(state, steps)?.stepKey).toBe(
      definition.questions[0]!.id,
    );

    state = moveNext(state, steps);
    expect(state).toEqual({ stepIndex: 2, direction: 1 });

    const clamped = moveNext(state, steps);
    expect(clamped).toBe(state);
  });

  it("moves back with direction -1 and restores the prior step", () => {
    const definition = definitionWith(["SHORT_TEXT", "EMAIL"], false);
    const steps = getConversationalSteps(definition);
    let state = moveNext(createConversationalState(), steps);
    state = moveBack(state, true);
    expect(state).toEqual({ stepIndex: 0, direction: -1 });
    expect(getCurrentStep(state, steps)?.stepKey).toBe(
      definition.questions[0]!.id,
    );
  });

  it("rejects back at the first step and when policy disables it", () => {
    const initial = createConversationalState();
    expect(moveBack(initial, true)).toBe(initial);

    const advanced: typeof initial = { stepIndex: 1, direction: 1 };
    expect(moveBack(advanced, false)).toBe(advanced);
  });

  it("never skips steps on repeated next actions", () => {
    const definition = definitionWith(["SHORT_TEXT", "EMAIL", "YES_NO"], false);
    const steps = getConversationalSteps(definition);
    let state = createConversationalState();
    const visited: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      state = moveNext(state, steps);
      visited.push(getCurrentStep(state, steps)?.stepKey ?? "end");
    }
    expect(visited).toEqual([
      definition.questions[1]!.id,
      definition.questions[2]!.id,
      definition.questions[2]!.id,
      definition.questions[2]!.id,
      definition.questions[2]!.id,
    ]);
  });
});
