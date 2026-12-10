import { createStore, type StoreApi } from "zustand/vanilla";
import {
  builderReducer,
  type BuilderAction,
  type BuilderState,
} from "./builder-state";
import type { FormDefinition } from "@/lib/form-definition";

export const BUILDER_HISTORY_LIMIT = 100;
export const BUILDER_HISTORY_GROUP_WINDOW_MS = 600;

type SaveStatus =
  | "clean"
  | "dirty"
  | "scheduled"
  | "saving"
  | "retrying"
  | "error"
  | "conflict";

type BuilderStoreData = BuilderState & {
  past: FormDefinition[];
  future: FormDefinition[];
  revision: number;
  savedSnapshot: string;
  saveStatus: SaveStatus;
  saveError: string | null;
};

type BuilderStoreActions = {
  dispatch: (action: BuilderAction, groupKey?: string) => void;
  undo: () => void;
  redo: () => void;
  markScheduled: () => void;
  markSaving: () => void;
  markRetrying: () => void;
  resumeSave: () => void;
  markError: (message: string) => void;
  markConflict: (message: string) => void;
  markSaved: (definition: FormDefinition, revision: number) => void;
  restore: (definition: FormDefinition, revision: number) => void;
};

export type BuilderStore = BuilderStoreData & BuilderStoreActions;
export type BuilderStoreApi = StoreApi<BuilderStore>;

function snapshot(definition: FormDefinition) {
  return JSON.stringify(definition);
}

function isDocumentAction(action: BuilderAction) {
  return action.type !== "select";
}

function selectionForDefinition(
  selectedQuestionId: string | null,
  definition: FormDefinition,
) {
  return definition.questions.some(
    (question) => question.id === selectedQuestionId,
  )
    ? selectedQuestionId
    : (definition.questions.at(-1)?.id ?? null);
}

export function createBuilderStore(input: {
  definition: FormDefinition;
  revision: number;
}): BuilderStoreApi {
  const initialSnapshot = snapshot(input.definition);
  let lastGroup: { key: string; at: number } | null = null;

  return createStore<BuilderStore>()((set, get) => ({
    definition: input.definition,
    selectedQuestionId: input.definition.questions[0]?.id ?? null,
    past: [],
    future: [],
    revision: input.revision,
    savedSnapshot: initialSnapshot,
    saveStatus: "clean",
    saveError: null,
    dispatch: (action, groupKey) => {
      const current = get();
      const next = builderReducer(current, action);
      if (
        next === current ||
        snapshot(next.definition) === snapshot(current.definition)
      ) {
        if (next.selectedQuestionId !== current.selectedQuestionId) {
          lastGroup = null;
          set({ selectedQuestionId: next.selectedQuestionId });
        }
        return;
      }

      const now = Date.now();
      const grouped =
        isDocumentAction(action) &&
        groupKey !== undefined &&
        lastGroup?.key === groupKey &&
        now - lastGroup.at <= BUILDER_HISTORY_GROUP_WINDOW_MS;
      const past = grouped
        ? current.past
        : [...current.past, current.definition].slice(-BUILDER_HISTORY_LIMIT);
      lastGroup = groupKey ? { key: groupKey, at: now } : null;
      set({
        definition: next.definition,
        selectedQuestionId: next.selectedQuestionId,
        past,
        future: [],
        saveStatus:
          current.saveStatus === "conflict" || current.saveStatus === "error"
            ? current.saveStatus
            : current.saveStatus === "saving"
              ? "saving"
              : snapshot(next.definition) === current.savedSnapshot
                ? "clean"
                : "dirty",
        saveError:
          current.saveStatus === "conflict" || current.saveStatus === "error"
            ? current.saveError
            : null,
      });
    },
    undo: () => {
      const current = get();
      const previous = current.past.at(-1);
      if (!previous) return;
      lastGroup = null;
      set({
        definition: previous,
        selectedQuestionId: selectionForDefinition(
          current.selectedQuestionId,
          previous,
        ),
        past: current.past.slice(0, -1),
        future: [current.definition, ...current.future].slice(
          0,
          BUILDER_HISTORY_LIMIT,
        ),
        saveStatus:
          current.saveStatus === "conflict" || current.saveStatus === "error"
            ? current.saveStatus
            : current.saveStatus === "saving"
              ? "saving"
              : snapshot(previous) === current.savedSnapshot
                ? "clean"
                : "dirty",
        saveError:
          current.saveStatus === "conflict" || current.saveStatus === "error"
            ? current.saveError
            : null,
      });
    },
    redo: () => {
      const current = get();
      const next = current.future[0];
      if (!next) return;
      lastGroup = null;
      set({
        definition: next,
        selectedQuestionId: selectionForDefinition(
          current.selectedQuestionId,
          next,
        ),
        past: [...current.past, current.definition].slice(
          -BUILDER_HISTORY_LIMIT,
        ),
        future: current.future.slice(1),
        saveStatus:
          current.saveStatus === "conflict" || current.saveStatus === "error"
            ? current.saveStatus
            : current.saveStatus === "saving"
              ? "saving"
              : snapshot(next) === current.savedSnapshot
                ? "clean"
                : "dirty",
        saveError:
          current.saveStatus === "conflict" || current.saveStatus === "error"
            ? current.saveError
            : null,
      });
    },
    markScheduled: () => set({ saveStatus: "scheduled", saveError: null }),
    markSaving: () => set({ saveStatus: "saving", saveError: null }),
    markRetrying: () => set({ saveStatus: "retrying" }),
    resumeSave: () => set({ saveStatus: "dirty", saveError: null }),
    markError: (message) => set({ saveStatus: "error", saveError: message }),
    markConflict: (message) =>
      set({ saveStatus: "conflict", saveError: message }),
    markSaved: (definition, revision) => {
      const savedSnapshot = snapshot(definition);
      const current = get();
      const currentSnapshot = snapshot(current.definition);
      set({
        revision,
        savedSnapshot,
        saveStatus: currentSnapshot === savedSnapshot ? "clean" : "dirty",
        saveError: null,
      });
    },
    restore: (definition, revision) => {
      lastGroup = null;
      set({
        definition,
        selectedQuestionId: definition.questions[0]?.id ?? null,
        revision,
        savedSnapshot: snapshot(input.definition),
        past: [],
        future: [],
        saveStatus:
          snapshot(definition) === initialSnapshot ? "clean" : "dirty",
        saveError: null,
      });
    },
  }));
}

export function isBuilderDirty(state: BuilderStoreData) {
  return snapshot(state.definition) !== state.savedSnapshot;
}

export function getBuilderSnapshot(definition: FormDefinition) {
  return snapshot(definition);
}
