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

  it("updates a question config without changing selection or question identity", () => {
    let state: BuilderState = {
      definition: createEmptyFormDefinition(),
      selectedQuestionId: null,
    };
    state = builderReducer(state, { type: "add", questionType: "NUMBER" });
    const questionId = state.selectedQuestionId;
    if (!questionId) throw new Error("Added question was not selected.");

    state = builderReducer(state, {
      type: "updateConfig",
      questionId,
      config: {
        placeholder: "Years",
        min: 0,
        max: 120,
        integer: true,
      },
    });

    expect(state.selectedQuestionId).toBe(questionId);
    expect(state.definition.questions[0].id).toBe(questionId);
    expect(state.definition.questions[0]).toMatchObject({
      type: "NUMBER",
      config: { placeholder: "Years", min: 0, max: 120, integer: true },
    });
  });

  it("adds, renames, and reorders option IDs through reducer actions", () => {
    let state: BuilderState = {
      definition: createEmptyFormDefinition(),
      selectedQuestionId: null,
    };
    state = builderReducer(state, {
      type: "add",
      questionType: "DROPDOWN",
    });
    const questionId = state.selectedQuestionId;
    if (!questionId) throw new Error("Added question was not selected.");
    const original = state.definition.questions[0];
    if (!("options" in original.config)) throw new Error("Options missing");
    const optionId = crypto.randomUUID();

    state = builderReducer(state, { type: "addOption", questionId, optionId });
    state = builderReducer(state, {
      type: "updateOptionLabel",
      questionId,
      optionId,
      label: "Third",
    });
    state = builderReducer(state, {
      type: "moveOption",
      questionId,
      fromIndex: 2,
      toIndex: 0,
    });

    const updated = state.definition.questions[0];
    if (!("options" in updated.config)) throw new Error("Options missing");
    expect(updated.config.options[0]).toEqual({ id: optionId, label: "Third" });
    expect(updated.config.options.slice(1).map(({ id }) => id)).toEqual(
      original.config.options.map(({ id }) => id),
    );
    expect(state.selectedQuestionId).toBe(questionId);
  });

  it("applies theme presets and updates theme fields without touching questions", () => {
    let state: BuilderState = {
      definition: createEmptyFormDefinition(),
      selectedQuestionId: null,
    };
    state = builderReducer(state, { type: "add", questionType: "SHORT_TEXT" });
    const questionId = state.selectedQuestionId;

    state = builderReducer(state, { type: "applyPreset", preset: "dark" });
    expect(state.definition.theme.preset).toBe("dark");
    expect(state.definition.theme.backgroundColor).toBe("#0f172a");

    state = builderReducer(state, {
      type: "updateTheme",
      theme: { fontFamily: "serif", preset: "custom" },
    });
    expect(state.definition.theme.fontFamily).toBe("serif");
    expect(state.definition.theme.preset).toBe("custom");
    expect(state.definition.theme.backgroundColor).toBe("#0f172a");
    expect(state.definition.questions[0]?.id).toBe(questionId);
    expect(state.selectedQuestionId).toBe(questionId);
  });
});
