import {
  addQuestion,
  addQuestionOption,
  applyThemePreset,
  duplicateQuestion,
  moveQuestionOption,
  moveQuestion,
  removeQuestionOption,
  removeQuestion,
  updateQuestionConfig,
  updateQuestion,
  updateQuestionOptionLabel,
  updateTheme,
  type FormDefinition,
  type QuestionContent,
  type QuestionType,
  type ThemeContent,
} from "@/lib/form-definition";

export type BuilderState = {
  definition: FormDefinition;
  selectedQuestionId: string | null;
};

export type BuilderAction =
  | { type: "select"; questionId: string | null }
  | { type: "add"; questionType: QuestionType }
  | { type: "update"; questionId: string; content: QuestionContent }
  | { type: "updateConfig"; questionId: string; config: unknown }
  | { type: "addOption"; questionId: string; optionId: string }
  | {
      type: "updateOptionLabel";
      questionId: string;
      optionId: string;
      label: string;
    }
  | { type: "removeOption"; questionId: string; optionId: string }
  | {
      type: "moveOption";
      questionId: string;
      fromIndex: number;
      toIndex: number;
    }
  | { type: "remove"; questionId: string }
  | { type: "duplicate"; questionId: string }
  | { type: "move"; fromIndex: number; toIndex: number }
  | { type: "updateTheme"; theme: ThemeContent }
  | { type: "applyPreset"; preset: FormDefinition["theme"]["preset"] };

export function builderReducer(
  state: BuilderState,
  action: BuilderAction,
): BuilderState {
  switch (action.type) {
    case "select":
      return { ...state, selectedQuestionId: action.questionId };
    case "add": {
      const definition = addQuestion(state.definition, action.questionType);
      const added = definition.questions.at(-1);
      return {
        definition,
        selectedQuestionId: added?.id ?? state.selectedQuestionId,
      };
    }
    case "update":
      return {
        ...state,
        definition: updateQuestion(
          state.definition,
          action.questionId,
          action.content,
        ),
      };
    case "updateConfig":
      return {
        ...state,
        definition: updateQuestionConfig(
          state.definition,
          action.questionId,
          action.config,
        ),
      };
    case "addOption":
      return {
        ...state,
        definition: addQuestionOption(
          state.definition,
          action.questionId,
          action.optionId,
        ),
      };
    case "updateOptionLabel":
      return {
        ...state,
        definition: updateQuestionOptionLabel(
          state.definition,
          action.questionId,
          action.optionId,
          action.label,
        ),
      };
    case "removeOption":
      return {
        ...state,
        definition: removeQuestionOption(
          state.definition,
          action.questionId,
          action.optionId,
        ),
      };
    case "moveOption":
      return {
        ...state,
        definition: moveQuestionOption(
          state.definition,
          action.questionId,
          action.fromIndex,
          action.toIndex,
        ),
      };
    case "remove": {
      const index = state.definition.questions.findIndex(
        (question) => question.id === action.questionId,
      );
      if (index < 0) return state;
      const definition = removeQuestion(state.definition, action.questionId);
      const questions = definition.questions;
      return {
        definition,
        selectedQuestionId:
          state.selectedQuestionId === action.questionId
            ? (questions[Math.min(index, questions.length - 1)]?.id ?? null)
            : state.selectedQuestionId,
      };
    }
    case "duplicate": {
      const definition = duplicateQuestion(state.definition, action.questionId);
      const originalIndex = state.definition.questions.findIndex(
        (question) => question.id === action.questionId,
      );
      return {
        definition,
        selectedQuestionId:
          originalIndex < 0
            ? state.selectedQuestionId
            : (definition.questions[originalIndex + 1]?.id ??
              state.selectedQuestionId),
      };
    }
    case "move":
      return {
        ...state,
        definition: moveQuestion(
          state.definition,
          action.fromIndex,
          action.toIndex,
        ),
      };
    case "updateTheme":
      return {
        ...state,
        definition: updateTheme(state.definition, action.theme),
      };
    case "applyPreset":
      return {
        ...state,
        definition: applyThemePreset(state.definition, action.preset),
      };
  }
}
