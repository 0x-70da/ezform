import {
  addQuestion,
  duplicateQuestion,
  moveQuestion,
  removeQuestion,
  updateQuestion,
  type FormDefinition,
  type QuestionContent,
  type QuestionType,
} from "@/lib/form-definition";

export type BuilderState = {
  definition: FormDefinition;
  selectedQuestionId: string | null;
};

export type BuilderAction =
  | { type: "select"; questionId: string | null }
  | { type: "add"; questionType: QuestionType }
  | { type: "update"; questionId: string; content: QuestionContent }
  | { type: "remove"; questionId: string }
  | { type: "duplicate"; questionId: string }
  | { type: "move"; fromIndex: number; toIndex: number };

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
  }
}
