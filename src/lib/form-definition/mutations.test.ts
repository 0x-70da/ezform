import { describe, expect, it } from "vitest";
import {
  addQuestion,
  createEmptyFormDefinition,
  duplicateQuestion,
  formDefinitionSchema,
  moveQuestion,
  removeQuestion,
  updateQuestion,
} from "./index";

describe("form definition mutations", () => {
  it("adds registry-created questions without changing existing identities", () => {
    const original = addQuestion(createEmptyFormDefinition(), "SHORT_TEXT");
    const result = addQuestion(original, "MULTIPLE_CHOICE");

    expect(result.questions).toHaveLength(2);
    expect(result.questions[0].id).toBe(original.questions[0].id);
    expect(result.questions[1].type).toBe("MULTIPLE_CHOICE");
    expect(formDefinitionSchema.parse(result)).toEqual(result);
  });

  it("updates only the selected question's common content", () => {
    const definition = addQuestion(
      addQuestion(createEmptyFormDefinition(), "SHORT_TEXT"),
      "EMAIL",
    );
    const [target, other] = definition.questions;
    const result = updateQuestion(definition, target.id, {
      title: "Your name",
      description: "As it appears on your account",
      required: true,
    });

    expect(result.questions[0]).toMatchObject({
      id: target.id,
      type: target.type,
      config: target.config,
      title: "Your name",
      description: "As it appears on your account",
      required: true,
    });
    expect(result.questions[1]).toEqual(other);
    expect(definition.questions[0]).toEqual(target);
  });

  it("removes a question without changing the order or identities of others", () => {
    const definition = addQuestion(
      addQuestion(
        addQuestion(createEmptyFormDefinition(), "SHORT_TEXT"),
        "EMAIL",
      ),
      "DATE",
    );
    const result = removeQuestion(definition, definition.questions[1].id);

    expect(result.questions.map(({ type }) => type)).toEqual([
      "SHORT_TEXT",
      "DATE",
    ]);
    expect(formDefinitionSchema.parse(result)).toEqual(result);
  });

  it("moves a question by array order while preserving its identity", () => {
    const definition = addQuestion(
      addQuestion(
        addQuestion(createEmptyFormDefinition(), "SHORT_TEXT"),
        "EMAIL",
      ),
      "DATE",
    );
    const ids = definition.questions.map(({ id }) => id);
    const result = moveQuestion(definition, 0, 2);

    expect(result.questions.map(({ id }) => id)).toEqual([
      ids[1],
      ids[2],
      ids[0],
    ]);
    expect(definition.questions.map(({ id }) => id)).toEqual(ids);
  });

  it("duplicates choice questions with fresh question and option IDs", () => {
    const definition = addQuestion(
      createEmptyFormDefinition(),
      "MULTIPLE_CHOICE",
    );
    const original = definition.questions[0];
    const result = duplicateQuestion(definition, original.id);
    const duplicate = result.questions[1];

    expect(duplicate.id).not.toBe(original.id);
    expect(duplicate.type).toBe(original.type);
    if (
      duplicate.type !== "MULTIPLE_CHOICE" ||
      original.type !== "MULTIPLE_CHOICE"
    ) {
      throw new Error("Expected multiple choice questions.");
    }
    expect(duplicate.config.options.map(({ label }) => label)).toEqual(
      original.config.options.map(({ label }) => label),
    );
    expect(duplicate.config.options.map(({ id }) => id)).not.toEqual(
      original.config.options.map(({ id }) => id),
    );
    expect(definition.questions).toHaveLength(1);
    expect(formDefinitionSchema.parse(result)).toEqual(result);
  });

  it("returns the original definition for missing IDs and invalid move indices", () => {
    const definition = createEmptyFormDefinition();
    expect(removeQuestion(definition, "missing")).toBe(definition);
    expect(duplicateQuestion(definition, "missing")).toBe(definition);
    expect(moveQuestion(definition, -1, 0)).toBe(definition);
  });
});
