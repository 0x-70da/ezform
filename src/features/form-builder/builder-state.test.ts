import { describe, expect, it } from "vitest";
import { createEmptyFormDefinition } from "@/lib/form-definition";
import { builderReducer, type BuilderState } from "./builder-state";

describe("builderReducer", () => {
  it("selects added and duplicated questions and selects a neighbor on delete", () => {
    let state: BuilderState = {
      definition: createEmptyFormDefinition(),
      selectedQuestionId: null,
    };
    state = builderReducer(state, { type: "add", questionType: "SHORT_TEXT" });
    const firstId = state.selectedQuestionId;
    state = builderReducer(state, { type: "add", questionType: "EMAIL" });
    const secondId = state.selectedQuestionId;

    if (!firstId || !secondId)
      throw new Error("Added question was not selected.");
    expect(secondId).not.toBe(firstId);
    expect(state.definition.questions).toHaveLength(2);

    state = builderReducer(state, { type: "remove", questionId: secondId });
    expect(state.selectedQuestionId).toBe(firstId);
    expect(state.definition.questions.map(({ id }) => id)).toEqual([firstId]);
  });

  it("selects the duplicate inserted after the source", () => {
    let state: BuilderState = {
      definition: createEmptyFormDefinition(),
      selectedQuestionId: null,
    };
    state = builderReducer(state, {
      type: "add",
      questionType: "MULTIPLE_CHOICE",
    });
    const originalId = state.selectedQuestionId;
    if (!originalId) throw new Error("Added question was not selected.");
    state = builderReducer(state, {
      type: "duplicate",
      questionId: originalId,
    });

    expect(state.definition.questions).toHaveLength(2);
    expect(state.definition.questions[0].id).toBe(originalId);
    expect(state.selectedQuestionId).toBe(state.definition.questions[1].id);
    expect(state.selectedQuestionId).not.toBe(originalId);
  });
});
