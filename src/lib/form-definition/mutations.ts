import { createQuestion } from "./factories";
import { formDefinitionSchema, type FormDefinition } from "./schema";
import {
  questionSchema,
  type QuestionDefinition,
  type QuestionType,
} from "./question-registry";

export type QuestionContent = Partial<
  Pick<QuestionDefinition, "title" | "description" | "required">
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
