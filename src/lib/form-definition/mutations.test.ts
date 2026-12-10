import { describe, expect, it } from "vitest";
import {
  addQuestionOption,
  addQuestion,
  createEmptyFormDefinition,
  duplicateQuestion,
  formDefinitionSchema,
  moveQuestionOption,
  moveQuestion,
  removeQuestionOption,
  removeQuestion,
  updateQuestionConfig,
  updateQuestion,
  updateQuestionOptionLabel,
} from "./index";

describe("form definition mutations", () => {
  it("updates a config immutably and preserves unrelated question IDs", () => {
    const definition = addQuestion(
      addQuestion(createEmptyFormDefinition(), "SHORT_TEXT"),
      "NUMBER",
    );
    const [textQuestion, numberQuestion] = definition.questions;

    const updated = updateQuestionConfig(definition, numberQuestion.id, {
      ...numberQuestion.config,
      min: 2,
      max: 10,
    });

    expect(updated.questions[0]).toEqual(textQuestion);
    expect(updated.questions[1].id).toBe(numberQuestion.id);
    expect(updated.questions[1].config).toEqual({
      ...numberQuestion.config,
      min: 2,
      max: 10,
    });
    expect(definition.questions[1].config).toEqual(numberQuestion.config);
    expect(formDefinitionSchema.safeParse(updated).success).toBe(true);
  });

  it("rejects configs that violate the selected type schema", () => {
    const definition = addQuestion(createEmptyFormDefinition(), "RATING");
    const question = definition.questions[0];

    expect(() =>
      updateQuestionConfig(definition, question.id, {
        ...question.config,
        style: "hearts",
      }),
    ).toThrow();
  });

  it("manages choice options while preserving their stable IDs", () => {
    const definition = addQuestion(
      createEmptyFormDefinition(),
      "MULTIPLE_CHOICE",
    );
    const question = definition.questions[0];
    if (!("options" in question.config)) throw new Error("Options missing");
    const originalIds = question.config.options.map(({ id }) => id);
    const withOption = addQuestionOption(
      definition,
      question.id,
      crypto.randomUUID(),
    );
    const newQuestion = withOption.questions[0];
    if (!("options" in newQuestion.config)) throw new Error("Options missing");
    expect(newQuestion.config.options).toHaveLength(3);
    expect(newQuestion.config.options.slice(0, 2).map(({ id }) => id)).toEqual(
      originalIds,
    );

    const optionId = newQuestion.config.options[2].id;
    const relabeled = updateQuestionOptionLabel(
      withOption,
      question.id,
      optionId,
      "Other",
    );
    const reordered = moveQuestionOption(relabeled, question.id, 2, 0);
    const withoutOption = removeQuestionOption(
      reordered,
      question.id,
      optionId,
    );
    const finalQuestion = withoutOption.questions[0];
    if (!("options" in finalQuestion.config))
      throw new Error("Options missing");

    expect(finalQuestion.config.options.map(({ id }) => id)).toEqual(
      originalIds,
    );
    expect(definition.questions[0]).toEqual(question);
    expect(formDefinitionSchema.safeParse(withoutOption).success).toBe(true);
  });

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
