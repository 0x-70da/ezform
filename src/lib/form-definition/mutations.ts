import { createQuestion } from "./factories";
import { FORM_DEFINITION_LIMITS } from "./constants";
import { themePresetDefinitions } from "./theme";
import { formDefinitionSchema, type FormDefinition } from "./schema";
import {
  questionSchema,
  type QuestionDefinition,
  type QuestionOption,
  type QuestionType,
} from "./question-registry";

export type QuestionContent = Partial<
  Pick<QuestionDefinition, "title" | "description" | "required">
>;

export type ThemeContent = Partial<
  Pick<FormDefinition["theme"], keyof FormDefinition["theme"]>
>;

function parseDefinition(definition: FormDefinition): FormDefinition {
  return formDefinitionSchema.parse(definition);
}

export function addQuestion(
  definition: FormDefinition,
  type: QuestionType,
): FormDefinition {
  return parseDefinition({
    ...definition,
    questions: [...definition.questions, createQuestion(type)],
  });
}

export function updateQuestion(
  definition: FormDefinition,
  questionId: string,
  content: QuestionContent,
): FormDefinition {
  return parseDefinition({
    ...definition,
    questions: definition.questions.map((question) =>
      question.id === questionId ? { ...question, ...content } : question,
    ),
  });
}

export function updateQuestionConfig(
  definition: FormDefinition,
  questionId: string,
  config: unknown,
): FormDefinition {
  const question = definition.questions.find(({ id }) => id === questionId);
  if (!question) return definition;

  const updatedQuestion = questionSchema.parse({ ...question, config });
  return parseDefinition({
    ...definition,
    questions: definition.questions.map((candidate) =>
      candidate.id === questionId ? updatedQuestion : candidate,
    ),
  });
}

function updateQuestionOptions(
  definition: FormDefinition,
  questionId: string,
  update: (options: QuestionOption[]) => QuestionOption[],
): FormDefinition {
  const question = definition.questions.find(({ id }) => id === questionId);
  if (!question || !("options" in question.config)) return definition;
  return updateQuestionConfig(definition, questionId, {
    ...question.config,
    options: update(question.config.options),
  });
}

export function addQuestionOption(
  definition: FormDefinition,
  questionId: string,
  optionId: string,
): FormDefinition {
  return updateQuestionOptions(definition, questionId, (options) => {
    if (options.length >= FORM_DEFINITION_LIMITS.optionsPerQuestion) {
      return options;
    }
    return [...options, { id: optionId, label: "" }];
  });
}

export function updateQuestionOptionLabel(
  definition: FormDefinition,
  questionId: string,
  optionId: string,
  label: string,
): FormDefinition {
  return updateQuestionOptions(definition, questionId, (options) =>
    options.map((option) =>
      option.id === optionId ? { ...option, label } : option,
    ),
  );
}

export function removeQuestionOption(
  definition: FormDefinition,
  questionId: string,
  optionId: string,
): FormDefinition {
  return updateQuestionOptions(definition, questionId, (options) =>
    options.filter((option) => option.id !== optionId),
  );
}

export function moveQuestionOption(
  definition: FormDefinition,
  questionId: string,
  fromIndex: number,
  toIndex: number,
): FormDefinition {
  return updateQuestionOptions(definition, questionId, (options) => {
    if (
      !Number.isInteger(fromIndex) ||
      !Number.isInteger(toIndex) ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= options.length ||
      toIndex >= options.length ||
      fromIndex === toIndex
    ) {
      return options;
    }
    const reordered = [...options];
    const [option] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, option);
    return reordered;
  });
}

export function removeQuestion(
  definition: FormDefinition,
  questionId: string,
): FormDefinition {
  if (!definition.questions.some((question) => question.id === questionId)) {
    return definition;
  }
  return parseDefinition({
    ...definition,
    questions: definition.questions.filter(
      (question) => question.id !== questionId,
    ),
  });
}

export function moveQuestion(
  definition: FormDefinition,
  fromIndex: number,
  toIndex: number,
): FormDefinition {
  const { questions } = definition;
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= questions.length ||
    toIndex >= questions.length ||
    fromIndex === toIndex
  ) {
    return definition;
  }

  const reordered = [...questions];
  const [question] = reordered.splice(fromIndex, 1);
  reordered.splice(toIndex, 0, question);
  return parseDefinition({ ...definition, questions: reordered });
}

function cloneQuestionConfig(question: QuestionDefinition): unknown {
  if ("options" in question.config) {
    return {
      ...question.config,
      options: question.config.options.map((option) => ({
        ...option,
        id: crypto.randomUUID(),
      })),
    };
  }
  return structuredClone(question.config);
}

export function duplicateQuestion(
  definition: FormDefinition,
  questionId: string,
): FormDefinition {
  const index = definition.questions.findIndex(
    (question) => question.id === questionId,
  );
  if (index < 0) return definition;

  const original = definition.questions[index];
  const duplicate = questionSchema.parse({
    ...original,
    id: crypto.randomUUID(),
    config: cloneQuestionConfig(original),
  });
  const questions = [...definition.questions];
  questions.splice(index + 1, 0, duplicate);
  return parseDefinition({ ...definition, questions });
}

// Theme mutations

const CONTRAST_FIELDS = new Set([
  "textColor",
  "primaryColor",
  "secondaryColor",
]);

/**
 * Parses a candidate definition after a theme edit. When the only failures
 * are theme contrast rules, the candidate is returned unvalidated: the
 * builder keeps it as a visible invalid draft and blocks autosave until the
 * colors are corrected, mirroring invalid question-config drafts. The
 * server-side schema still rejects it, so a bypassed client cannot persist
 * an inaccessible theme.
 */
function parseThemeEdit(definition: FormDefinition): FormDefinition {
  const parsed = formDefinitionSchema.safeParse(definition);
  if (parsed.success) return parsed.data;
  const onlyContrastFailures = parsed.error.issues.every(
    (issue) =>
      issue.path.length === 2 &&
      issue.path[0] === "theme" &&
      CONTRAST_FIELDS.has(String(issue.path[1])) &&
      issue.message.toLowerCase().includes("contrast"),
  );
  if (onlyContrastFailures) return definition;
  return formDefinitionSchema.parse(definition);
}

export function updateTheme(
  definition: FormDefinition,
  themeUpdate: ThemeContent,
): FormDefinition {
  return parseThemeEdit({
    ...definition,
    theme: { ...definition.theme, ...themeUpdate },
  });
}

export function applyThemePreset(
  definition: FormDefinition,
  preset: FormDefinition["theme"]["preset"],
): FormDefinition {
  const presetTheme = themePresetDefinitions[preset];
  // Applying a preset overwrites every theme setting as one edit. The
  // built-in presets all satisfy the contrast rules, so strict parsing holds.
  return parseDefinition({
    ...definition,
    theme: presetTheme,
  });
}
