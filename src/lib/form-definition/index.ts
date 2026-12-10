export {
  CANONICAL_EMPTY_DEFINITION,
  CURRENT_SCHEMA_VERSION,
  FORM_DEFINITION_LIMITS,
} from "./constants";
export {
  cloneFormDefinitionForDuplicate,
  createEmptyFormDefinition,
  createQuestion,
} from "./factories";
export {
  addQuestionOption,
  addQuestion,
  duplicateQuestion,
  moveQuestionOption,
  moveQuestion,
  removeQuestionOption,
  removeQuestion,
  updateQuestionConfig,
  updateQuestion,
  updateQuestionOptionLabel,
  type QuestionContent,
} from "./mutations";
export { InvalidFormDefinitionError, migrateFormDefinition } from "./migrate";
export {
  getQuestionTypeDefinition,
  questionRegistry,
  questionSchema,
  questionTypeIds,
  type QuestionConfig,
  type QuestionDefinition,
  type QuestionOption,
  type QuestionType,
  type QuestionTypeDefinition,
} from "./question-registry";
export {
  formDefinitionSchema,
  type FormDefinition,
  type FormDefinitionScreen,
  type FormDefinitionSettings,
  type FormDefinitionThankYouScreen,
  type FormDefinitionTheme,
} from "./schema";
