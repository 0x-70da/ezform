import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyFormDefinition } from "@/lib/form-definition";
import {
  BUILDER_HISTORY_LIMIT,
  createBuilderStore,
  isBuilderDirty,
} from "./builder-store";

describe("builder store history", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  it("groups rapid edits to one field and supports undo/redo", () => {
    const store = createBuilderStore({
      definition: createEmptyFormDefinition(),
      revision: 3,
    });
    store.getState().dispatch({ type: "add", questionType: "SHORT_TEXT" });
    const questionId = store.getState().selectedQuestionId;
    if (!questionId) throw new Error("Question was not selected");
    store.getState().dispatch(
      {
        type: "update",
        questionId,
        content: { title: "N" },
      },
      `question:${questionId}:title`,
    );
    vi.advanceTimersByTime(200);
    store.getState().dispatch(
      {
        type: "update",
        questionId,
        content: { title: "Name" },
      },
      `question:${questionId}:title`,
    );

    expect(store.getState().past).toHaveLength(2);
    store.getState().undo();
    expect(store.getState().definition.questions[0].title).toBe("");
    expect(store.getState().redo).toBeTypeOf("function");
    store.getState().redo();
    expect(store.getState().definition.questions[0].title).toBe("Name");
    expect(isBuilderDirty(store.getState())).toBe(true);
  });

  it("clears redo on a new edit, excludes selection, and caps history", () => {
    const store = createBuilderStore({
      definition: createEmptyFormDefinition(),
      revision: 0,
    });
    store.getState().dispatch({ type: "add", questionType: "SHORT_TEXT" });
    const questionId = store.getState().selectedQuestionId;
    if (!questionId) throw new Error("Question was not selected");
    const historyAfterAdd = store.getState().past.length;
    store.getState().dispatch({ type: "select", questionId: null });
    expect(store.getState().past).toHaveLength(historyAfterAdd);
    store.getState().undo();
    expect(store.getState().future).toHaveLength(1);
    store.getState().dispatch({ type: "add", questionType: "EMAIL" });
    expect(store.getState().future).toHaveLength(0);

    for (let index = 0; index < BUILDER_HISTORY_LIMIT + 10; index += 1) {
      const current = store.getState().definition.questions[0];
      if (!current) break;
      store.getState().dispatch({
        type: "update",
        questionId: current.id,
        content: { title: `Title ${index}` },
      });
      vi.advanceTimersByTime(700);
    }
    expect(store.getState().past.length).toBeLessThanOrEqual(
      BUILDER_HISTORY_LIMIT,
    );
  });

  it("advances the saved snapshot without marking later edits clean", () => {
    const store = createBuilderStore({
      definition: createEmptyFormDefinition(),
      revision: 4,
    });
    store.getState().dispatch({ type: "add", questionType: "EMAIL" });
    const submitted = store.getState().definition;
    store.getState().dispatch({ type: "add", questionType: "DATE" });
    store.getState().markSaved(submitted, 5);

    expect(store.getState().revision).toBe(5);
    expect(store.getState().saveStatus).toBe("dirty");
    expect(isBuilderDirty(store.getState())).toBe(true);
  });

  it("returns to clean when undo restores the confirmed document", () => {
    const store = createBuilderStore({
      definition: createEmptyFormDefinition(),
      revision: 1,
    });
    store.getState().dispatch({ type: "add", questionType: "EMAIL" });
    store.getState().undo();
    expect(store.getState().saveStatus).toBe("clean");
    expect(isBuilderDirty(store.getState())).toBe(false);
  });

  it("keeps terminal save errors paused until an explicit retry", () => {
    const store = createBuilderStore({
      definition: createEmptyFormDefinition(),
      revision: 1,
    });
    store.getState().dispatch({ type: "add", questionType: "EMAIL" });
    store.getState().markError("You do not have permission to edit this form.");
    const questionId = store.getState().selectedQuestionId;
    if (!questionId) throw new Error("Question was not selected");
    store.getState().dispatch({
      type: "update",
      questionId,
      content: { title: "Local change remains" },
    });
    expect(store.getState().saveStatus).toBe("error");
    store.getState().resumeSave();
    expect(store.getState().saveStatus).toBe("dirty");
    expect(store.getState().saveError).toBeNull();
  });

  it("keeps the in-flight status when an edit returns to the saved snapshot", () => {
    const store = createBuilderStore({
      definition: createEmptyFormDefinition(),
      revision: 0,
    });
    store.getState().dispatch({ type: "add", questionType: "SHORT_TEXT" });
    store.getState().markSaving();
    store.getState().undo();

    expect(store.getState().definition).toEqual(createEmptyFormDefinition());
    expect(store.getState().saveStatus).toBe("saving");
    expect(isBuilderDirty(store.getState())).toBe(false);
  });
});
