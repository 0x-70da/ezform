import { z } from "zod";
import type { QuestionDefinition } from "./question-registry";
import type { FormDefinition } from "./schema";

export type AnswerValue = string | string[] | number | boolean | null;

/** Answers keyed by stable question id. Missing/undefined means unanswered. */
export type FormAnswers = Record<string, AnswerValue | undefined>;

export type AnswerIssueCode =
  | "REQUIRED"
  | "INVALID_EMAIL"
  | "INVALID_URL"
  | "TEXT_TOO_SHORT"
  | "TEXT_TOO_LONG"
  | "NUMBER_RANGE"
  | "INTEGER_REQUIRED"
  | "DATE_RANGE"
  | "INVALID_CHOICE"
  | "DUPLICATE_SELECTION"
  | "SELECTION_TOO_FEW"
  | "SELECTION_TOO_MANY"
  | "RATING_RANGE"
  | "OPINION_RANGE"
  | "INVALID_ANSWER"
  | "UNKNOWN_QUESTION";

export type AnswerIssue = {
  questionId: string;
  code: AnswerIssueCode;
  message: string;
};

function labelFor(question: QuestionDefinition): string {
  return question.title.trim() || "Untitled question";
}

type IssueSink = {
  addIssue: (issue: {
    code: "custom";
    message: string;
    params: { answerCode: AnswerIssueCode };
  }) => void;
};

function fail(ctx: IssueSink, code: AnswerIssueCode, message: string) {
  ctx.addIssue({ code: "custom", message, params: { answerCode: code } });
}

export function isAnswerEmpty(value: unknown): boolean {
  return isEmpty(value);
}

function isEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function checkTextLike(
  question: Extract<
    QuestionDefinition,
    {
      type: "SHORT_TEXT" | "LONG_TEXT" | "EMAIL" | "PHONE" | "URL" | "DATE";
    }
  >,
  value: unknown,
  ctx: IssueSink,
) {
  const label = labelFor(question);
  if (typeof value !== "string") {
    fail(ctx, "INVALID_ANSWER", `${label} expects a text answer.`);
    return;
  }
  const trimmed = value.trim();
  switch (question.type) {
    case "EMAIL":
      if (!z.email().safeParse(trimmed).success)
        fail(ctx, "INVALID_EMAIL", `${label} needs a valid email address.`);
      break;
    case "URL":
      if (!z.url().safeParse(trimmed).success)
        fail(ctx, "INVALID_URL", `${label} needs a valid web address.`);
      break;
    case "DATE": {
      if (!z.iso.date().safeParse(trimmed).success) {
        fail(ctx, "DATE_RANGE", `${label} needs a valid date.`);
        break;
      }
      const { minDate, maxDate } = question.config;
      if (
        (minDate !== null && trimmed < minDate) ||
        (maxDate !== null && trimmed > maxDate)
      ) {
        fail(ctx, "DATE_RANGE", `${label} is outside the allowed date range.`);
      }
      break;
    }
    case "SHORT_TEXT":
    case "LONG_TEXT": {
      const { minLength, maxLength } = question.config;
      if (minLength !== null && value.length < minLength)
        fail(
          ctx,
          "TEXT_TOO_SHORT",
          `${label} needs at least ${minLength} characters.`,
        );
      if (maxLength !== null && value.length > maxLength)
        fail(
          ctx,
          "TEXT_TOO_LONG",
          `${label} must be ${maxLength} characters or fewer.`,
        );
      break;
    }
    case "PHONE":
      break;
  }
}

function checkNumeric(
  question: Extract<
    QuestionDefinition,
    { type: "NUMBER" | "RATING" | "OPINION_SCALE" }
  >,
  value: unknown,
  ctx: IssueSink,
) {
  const label = labelFor(question);
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(
      ctx,
      question.type === "NUMBER"
        ? "NUMBER_RANGE"
        : question.type === "RATING"
          ? "RATING_RANGE"
          : "OPINION_RANGE",
      `${label} expects a numeric answer.`,
    );
    return;
  }
  if (question.type === "NUMBER") {
    if (question.config.integer && !Number.isInteger(value)) {
      fail(ctx, "INTEGER_REQUIRED", `${label} needs a whole number.`);
      return;
    }
    const { min, max } = question.config;
    if ((min !== null && value < min) || (max !== null && value > max)) {
      fail(ctx, "NUMBER_RANGE", `${label} is outside the allowed range.`);
    }
    return;
  }
  if (question.type === "RATING") {
    if (
      !Number.isInteger(value) ||
      value < 1 ||
      value > question.config.scale
    ) {
      fail(
        ctx,
        "RATING_RANGE",
        `${label} must be between 1 and ${question.config.scale}.`,
      );
    }
    return;
  }
  if (
    !Number.isInteger(value) ||
    value < question.config.min ||
    value > question.config.max
  ) {
    fail(
      ctx,
      "OPINION_RANGE",
      `${label} must be between ${question.config.min} and ${question.config.max}.`,
    );
  }
}

function checkSingleChoice(
  question: Extract<
    QuestionDefinition,
    { type: "MULTIPLE_CHOICE" | "DROPDOWN" }
  >,
  value: unknown,
  ctx: IssueSink,
) {
  const label = labelFor(question);
  if (typeof value !== "string") {
    fail(ctx, "INVALID_CHOICE", `${label} expects a single choice.`);
    return;
  }
  if (!question.config.options.some((option) => option.id === value)) {
    fail(ctx, "INVALID_CHOICE", `${label} has an invalid choice.`);
  }
}

function checkCheckboxes(
  question: Extract<QuestionDefinition, { type: "CHECKBOXES" }>,
  value: unknown,
  ctx: IssueSink,
) {
  const label = labelFor(question);
  if (
    !Array.isArray(value) ||
    value.some((entry) => typeof entry !== "string")
  ) {
    fail(ctx, "INVALID_CHOICE", `${label} expects a list of choices.`);
    return;
  }
  const selections = value as string[];
  if (new Set(selections).size !== selections.length) {
    fail(ctx, "DUPLICATE_SELECTION", `${label} has duplicate selections.`);
  }
  const optionIds = new Set(question.config.options.map((option) => option.id));
  if (selections.some((id) => !optionIds.has(id))) {
    fail(ctx, "INVALID_CHOICE", `${label} has an invalid choice.`);
  }
  const { minSelections, maxSelections } = question.config;
  if (minSelections !== null && selections.length < minSelections) {
    fail(
      ctx,
      "SELECTION_TOO_FEW",
      `${label} needs at least ${minSelections} selections.`,
    );
  }
  if (maxSelections !== null && selections.length > maxSelections) {
    fail(
      ctx,
      "SELECTION_TOO_MANY",
      `${label} allows at most ${maxSelections} selections.`,
    );
  }
}

function checkQuestionAnswer(
  question: QuestionDefinition,
  value: unknown,
  ctx: IssueSink,
) {
  if (isAnswerEmpty(value)) {
    if (question.required) {
      fail(ctx, "REQUIRED", `${labelFor(question)} is required.`);
    }
    return;
  }
  switch (question.type) {
    case "SHORT_TEXT":
    case "LONG_TEXT":
    case "EMAIL":
    case "PHONE":
    case "URL":
    case "DATE":
      checkTextLike(question, value, ctx);
      break;
    case "NUMBER":
    case "RATING":
    case "OPINION_SCALE":
      checkNumeric(question, value, ctx);
      break;
    case "MULTIPLE_CHOICE":
    case "DROPDOWN":
      checkSingleChoice(question, value, ctx);
      break;
    case "CHECKBOXES":
      checkCheckboxes(question, value, ctx);
      break;
    case "YES_NO":
      if (typeof value !== "boolean") {
        fail(
          ctx,
          "INVALID_ANSWER",
          `${labelFor(question)} expects a yes or no answer.`,
        );
      }
      break;
  }
}

/**
 * Builds the Zod object schema for a definition's answers, keyed by
 * question id. This is the single validation source shared by the public
 * renderer (via zodResolver) and server-side submission (MVP-17).
 */
export function buildAnswerSchema(definition: FormDefinition) {
  const shape: Record<string, z.ZodType> = {};
  for (const question of definition.questions) {
    shape[question.id] = z.unknown().optional();
  }
  // Object-level refinement: per-field refinements do not run for missing
  // optional keys in Zod, so required checks live here with explicit paths.
  return z.object(shape).superRefine((answers, ctx) => {
    for (const question of definition.questions) {
      const sink: IssueSink = {
        addIssue: (issue) => ctx.addIssue({ ...issue, path: [question.id] }),
      };
      checkQuestionAnswer(question, answers[question.id], sink);
    }
  });
}

export type AnswerSchema = ReturnType<typeof buildAnswerSchema>;

/**
 * Counts questions with a non-empty answer, using the same emptiness
 * semantics as validation (missing/null/blank-string/empty-array are
 * unanswered; `false` and `0` are answered). Used for progress displays.
 */
export function countAnsweredQuestions(
  definition: FormDefinition,
  answers: Record<string, unknown>,
): number {
  return definition.questions.filter(
    (question) => !isAnswerEmpty(answers[question.id]),
  ).length;
}

function toAnswerIssueCode(value: unknown): AnswerIssueCode {
  const codes: readonly AnswerIssueCode[] = [
    "REQUIRED",
    "INVALID_EMAIL",
    "INVALID_URL",
    "TEXT_TOO_SHORT",
    "TEXT_TOO_LONG",
    "NUMBER_RANGE",
    "INTEGER_REQUIRED",
    "DATE_RANGE",
    "INVALID_CHOICE",
    "DUPLICATE_SELECTION",
    "SELECTION_TOO_FEW",
    "SELECTION_TOO_MANY",
    "RATING_RANGE",
    "OPINION_RANGE",
    "INVALID_ANSWER",
    "UNKNOWN_QUESTION",
  ];
  return codes.includes(value as AnswerIssueCode)
    ? (value as AnswerIssueCode)
    : "INVALID_ANSWER";
}

/**
 * Validates an untrusted answers record against a definition. Never
 * throws: wrong runtime types produce coded issues. Unknown answer keys
 * are reported after all known-question issues, in key order.
 */
export function validateAnswers(
  definition: FormDefinition,
  answers: Record<string, unknown>,
): { valid: boolean; issues: AnswerIssue[] } {
  const issues: AnswerIssue[] = [];
  const knownIds = new Set(definition.questions.map((q) => q.id));
  const knownAnswers: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(answers)) {
    if (knownIds.has(key)) {
      knownAnswers[key] = value;
    }
  }

  const parsed = buildAnswerSchema(definition).safeParse(knownAnswers);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const questionId = String(issue.path[0] ?? "");
      const params = (issue as { params?: { answerCode?: unknown } }).params;
      issues.push({
        questionId,
        code: toAnswerIssueCode(params?.answerCode),
        message: issue.message,
      });
    }
  }

  for (const key of Object.keys(answers)) {
    if (!knownIds.has(key)) {
      issues.push({
        questionId: key,
        code: "UNKNOWN_QUESTION",
        message:
          "An answer was provided for a question that is not part of this form.",
      });
    }
  }

  return { valid: issues.length === 0, issues };
}
