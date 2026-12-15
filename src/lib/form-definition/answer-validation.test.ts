import { describe, expect, it } from "vitest";
import {
  buildAnswerSchema,
  countAnsweredQuestions,
  createEmptyFormDefinition,
  createQuestion,
  formDefinitionSchema,
  validateAnswers,
  type FormDefinition,
  type QuestionDefinition,
} from ".";

function definitionWith(questions: QuestionDefinition[]): FormDefinition {
  return formDefinitionSchema.parse({
    ...createEmptyFormDefinition(),
    questions,
  });
}

function titled(
  type: QuestionDefinition["type"],
  overrides: Partial<QuestionDefinition> = {},
): QuestionDefinition {
  return {
    ...createQuestion(type),
    title: "Q",
    ...overrides,
  } as QuestionDefinition;
}

function codesFor(
  questions: QuestionDefinition[],
  answers: Record<string, unknown>,
) {
  return validateAnswers(definitionWith(questions), answers).issues.map(
    (issue) => issue.code,
  );
}

describe("validateAnswers", () => {
  it("accepts a complete valid answer set for every question type", () => {
    const questions = [
      titled("SHORT_TEXT"),
      titled("LONG_TEXT"),
      titled("MULTIPLE_CHOICE"),
      titled("CHECKBOXES"),
      titled("DROPDOWN"),
      titled("EMAIL"),
      titled("NUMBER"),
      titled("PHONE"),
      titled("URL"),
      titled("DATE"),
      titled("RATING"),
      titled("OPINION_SCALE"),
      titled("YES_NO"),
    ];
    const answers: Record<string, unknown> = {};
    for (const question of questions) {
      switch (question.type) {
        case "SHORT_TEXT":
        case "LONG_TEXT":
          answers[question.id] = "some text";
          break;
        case "MULTIPLE_CHOICE":
        case "DROPDOWN":
          answers[question.id] = question.config.options[0]!.id;
          break;
        case "CHECKBOXES":
          answers[question.id] = [question.config.options[0]!.id];
          break;
        case "EMAIL":
          answers[question.id] = "a@example.com";
          break;
        case "NUMBER":
          answers[question.id] = 42;
          break;
        case "PHONE":
          answers[question.id] = "+1 555 0100";
          break;
        case "URL":
          answers[question.id] = "https://example.com";
          break;
        case "DATE":
          answers[question.id] = "2026-01-15";
          break;
        case "RATING":
          answers[question.id] = 4;
          break;
        case "OPINION_SCALE":
          answers[question.id] = 3;
          break;
        case "YES_NO":
          answers[question.id] = true;
          break;
      }
    }
    expect(validateAnswers(definitionWith(questions), answers)).toEqual({
      valid: true,
      issues: [],
    });
  });

  it("flags required questions and allows optional empty answers", () => {
    const required = titled("SHORT_TEXT", { required: true });
    const optional = titled("EMAIL");
    expect(codesFor([required, optional], {})).toEqual(["REQUIRED"]);
    expect(codesFor([required, optional], { [required.id]: "  " })).toEqual([
      "REQUIRED",
    ]);
    expect(codesFor([optional], { [optional.id]: "" })).toEqual([]);
  });

  it("validates email and URL shapes", () => {
    const email = titled("EMAIL");
    const url = titled("URL");
    expect(codesFor([email], { [email.id]: "not-an-email" })).toEqual([
      "INVALID_EMAIL",
    ]);
    expect(codesFor([url], { [url.id]: "not a url" })).toEqual(["INVALID_URL"]);
    expect(codesFor([email], { [email.id]: " a@example.com " })).toEqual([]);
  });

  it("enforces text length bounds", () => {
    const question = titled("SHORT_TEXT");
    if (question.type !== "SHORT_TEXT") throw new Error("expected short text");
    question.config = { placeholder: "", minLength: 3, maxLength: 5 };
    expect(codesFor([question], { [question.id]: "ab" })).toEqual([
      "TEXT_TOO_SHORT",
    ]);
    expect(codesFor([question], { [question.id]: "abcdef" })).toEqual([
      "TEXT_TOO_LONG",
    ]);
    expect(codesFor([question], { [question.id]: "abcd" })).toEqual([]);
  });

  it("enforces number bounds and the integer flag", () => {
    const question = titled("NUMBER");
    if (question.type !== "NUMBER") throw new Error("expected number");
    question.config = { placeholder: "", min: 1, max: 10, integer: true };
    expect(codesFor([question], { [question.id]: 0 })).toEqual([
      "NUMBER_RANGE",
    ]);
    expect(codesFor([question], { [question.id]: 11 })).toEqual([
      "NUMBER_RANGE",
    ]);
    expect(codesFor([question], { [question.id]: 2.5 })).toEqual([
      "INTEGER_REQUIRED",
    ]);
    expect(codesFor([question], { [question.id]: "3" })).toEqual([
      "NUMBER_RANGE",
    ]);
    expect(codesFor([question], { [question.id]: 10 })).toEqual([]);
  });

  it("enforces date shape and bounds", () => {
    const question = titled("DATE");
    if (question.type !== "DATE") throw new Error("expected date");
    question.config = { minDate: "2026-01-01", maxDate: "2026-12-31" };
    expect(codesFor([question], { [question.id]: "2025-12-31" })).toEqual([
      "DATE_RANGE",
    ]);
    expect(codesFor([question], { [question.id]: "2026-13-01" })).toEqual([
      "DATE_RANGE",
    ]);
    expect(codesFor([question], { [question.id]: "2026-06-15" })).toEqual([]);
  });

  it("validates single choice membership", () => {
    const question = titled("MULTIPLE_CHOICE");
    if (question.type !== "MULTIPLE_CHOICE")
      throw new Error("expected multiple choice");
    const validId = question.config.options[0]!.id;
    expect(codesFor([question], { [question.id]: "bogus" })).toEqual([
      "INVALID_CHOICE",
    ]);
    expect(codesFor([question], { [question.id]: [validId] })).toEqual([
      "INVALID_CHOICE",
    ]);
    expect(codesFor([question], { [question.id]: validId })).toEqual([]);
  });

  it("validates checkbox membership, duplicates, and selection counts", () => {
    const question = titled("CHECKBOXES");
    if (question.type !== "CHECKBOXES") throw new Error("expected checkboxes");
    const [first, second] = question.config.options;
    question.config = {
      ...question.config,
      minSelections: 2,
      maxSelections: 2,
    };
    expect(codesFor([question], { [question.id]: [first!.id] })).toEqual([
      "SELECTION_TOO_FEW",
    ]);
    expect(
      codesFor([question], {
        [question.id]: [first!.id, first!.id, second!.id],
      }),
    ).toEqual(
      expect.arrayContaining(["DUPLICATE_SELECTION", "SELECTION_TOO_MANY"]),
    );
    expect(
      codesFor([question], { [question.id]: ["nope", second!.id] }),
    ).toEqual(["INVALID_CHOICE"]);
    expect(
      codesFor([question], { [question.id]: [first!.id, second!.id] }),
    ).toEqual([]);
  });

  it("validates rating and opinion scale ranges", () => {
    const rating = titled("RATING");
    if (rating.type !== "RATING") throw new Error("expected rating");
    rating.config = { scale: 5, style: "stars" };
    expect(codesFor([rating], { [rating.id]: 6 })).toEqual(["RATING_RANGE"]);
    expect(codesFor([rating], { [rating.id]: 0 })).toEqual(["RATING_RANGE"]);
    expect(codesFor([rating], { [rating.id]: 5 })).toEqual([]);

    const opinion = titled("OPINION_SCALE");
    if (opinion.type !== "OPINION_SCALE") throw new Error("expected opinion");
    opinion.config = { min: 1, max: 5, minLabel: null, maxLabel: null };
    expect(codesFor([opinion], { [opinion.id]: 6 })).toEqual(["OPINION_RANGE"]);
    expect(codesFor([opinion], { [opinion.id]: 3 })).toEqual([]);
  });

  it("validates yes/no booleans", () => {
    const question = titled("YES_NO");
    expect(codesFor([question], { [question.id]: "yes" })).toEqual([
      "INVALID_ANSWER",
    ]);
    expect(codesFor([question], { [question.id]: false })).toEqual([]);
  });

  it("flags unknown answer keys after known-question issues", () => {
    const question = titled("SHORT_TEXT", { required: true });
    const result = validateAnswers(definitionWith([question]), {
      "unknown-id": "x",
    });
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual([
      "REQUIRED",
      "UNKNOWN_QUESTION",
    ]);
    expect(result.issues[1]?.questionId).toBe("unknown-id");
  });

  it("counts answered questions with validation emptiness semantics", () => {
    const questions = [
      titled("SHORT_TEXT"),
      titled("EMAIL"),
      titled("CHECKBOXES"),
      titled("NUMBER"),
      titled("YES_NO"),
    ];
    const [text, email, checkboxes, number, yesNo] = questions;
    const definition = definitionWith(questions);
    expect(countAnsweredQuestions(definition, {})).toBe(0);
    expect(
      countAnsweredQuestions(definition, {
        [text!.id]: "  ",
        [email!.id]: "",
        [checkboxes!.id]: [],
        [number!.id]: null,
      }),
    ).toBe(0);
    expect(
      countAnsweredQuestions(definition, {
        [text!.id]: "hi",
        [checkboxes!.id]: ["x"],
        [number!.id]: 0,
        [yesNo!.id]: false,
      }),
    ).toBe(4);
    expect(
      countAnsweredQuestions(definition, { [email!.id]: "a@example.com" }),
    ).toBe(1);
  });

  it("builds a zod schema that rejects invalid answers for resolvers", () => {
    const question = titled("EMAIL", { required: true });
    const schema = buildAnswerSchema(definitionWith([question]));
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ [question.id]: "nope" }).success).toBe(false);
    expect(schema.safeParse({ [question.id]: "a@example.com" }).success).toBe(
      true,
    );
  });
});
