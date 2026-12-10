import { CANONICAL_EMPTY_DEFINITION } from "./constants";
import {
  getQuestionTypeDefinition,
  questionSchema,
  type QuestionDefinition,
  type QuestionType,
} from "./question-registry";
import { formDefinitionSchema, type FormDefinition } from "./schema";

export function createEmptyFormDefinition(): FormDefinition {
  return formDefinitionSchema.parse(
    structuredClone(CANONICAL_EMPTY_DEFINITION),
  );
}

export function createQuestion(type: QuestionType): QuestionDefinition {
  const entry = getQuestionTypeDefinition(type);
  return questionSchema.parse({
    id: crypto.randomUUID(),
    type,
    title: "",
    description: "",
    required: false,
    config: entry.createDefaultConfig(),
  });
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

export function cloneFormDefinitionForDuplicate(
  definition: FormDefinition,
): FormDefinition {
  const clone = structuredClone(definition);
  return formDefinitionSchema.parse({
    ...clone,
    questions: clone.questions.map((question) =>
      questionSchema.parse({
        ...question,
        id: crypto.randomUUID(),
        config: cloneQuestionConfig(question),
      }),
    ),
  });
}
