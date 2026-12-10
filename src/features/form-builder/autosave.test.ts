import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createEmptyFormDefinition,
  createQuestion,
} from "@/lib/form-definition";
import { createAutosaveCoordinator } from "./autosave";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("autosave coordinator", () => {
  afterEach(() => vi.useRealTimers());

  it("debounces edits and serializes the newest snapshot using the returned revision", async () => {
    vi.useFakeTimers();
    const first = deferred<{ ok: true; revision: number }>();
    const saved: Array<[string, number]> = [];
    let definition = createEmptyFormDefinition();
    let revision = 2;
    let dirty = true;
    let blocked = false;
    const coordinator = createAutosaveCoordinator({
      debounceMs: 800,
      retryDelaysMs: [],
      getSnapshot: () => ({
        definition,
        serialized: JSON.stringify(definition),
        revision,
        dirty,
        blocked,
      }),
      save: vi.fn(async (sent, expected) => {
        saved.push([JSON.stringify(sent), expected]);
        return saved.length === 1
          ? first.promise
          : { ok: true as const, revision: 4 };
      }),
      onScheduled: vi.fn(),
      onSaving: vi.fn(),
      onRetrying: vi.fn(),
      onSaved: (sent, nextRevision) => {
        revision = nextRevision;
        dirty = JSON.stringify(definition) !== JSON.stringify(sent);
      },
      onError: vi.fn(),
      onConflict: vi.fn(),
    });

    coordinator.schedule();
    await vi.advanceTimersByTimeAsync(800);
    expect(saved).toHaveLength(1);
    definition = {
      ...definition,
      questions: [createQuestion("SHORT_TEXT")],
    };
    coordinator.schedule();
    expect(saved).toHaveLength(1);
    first.resolve({ ok: true, revision: 3 });
    await vi.advanceTimersByTimeAsync(0);
    expect(saved[0][1]).toBe(2);
    expect(saved[1][1]).toBe(3);
    expect(revision).toBe(4);
    coordinator.dispose();
  });

  it("retries thrown transient errors with bounded backoff but pauses on conflicts", async () => {
    vi.useFakeTimers();
    let attempts = 0;
    const statuses: string[] = [];
    const coordinator = createAutosaveCoordinator({
      retryDelaysMs: [100, 200],
      getSnapshot: () => ({
        definition: createEmptyFormDefinition(),
        serialized: "dirty",
        revision: 0,
        dirty: true,
        blocked: false,
      }),
      save: async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("temporary network issue");
        return { ok: false, code: "CONFLICT", message: "Conflict" };
      },
      onScheduled: vi.fn(),
      onSaving: vi.fn(),
      onRetrying: () => statuses.push("retrying"),
      onSaved: vi.fn(),
      onError: vi.fn(),
      onConflict: (message) => statuses.push(message),
      debounceMs: 0,
    });
    coordinator.retry();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(100);
    await vi.advanceTimersByTimeAsync(200);
    expect(attempts).toBe(3);
    expect(statuses).toEqual(["retrying", "retrying", "Conflict"]);
    coordinator.dispose();
  });

  it("persists a revert to the prior snapshot after an in-flight write", async () => {
    vi.useFakeTimers();
    const first = deferred<{ ok: true; revision: number }>();
    const baseline = createEmptyFormDefinition();
    const changed = {
      ...baseline,
      questions: [createQuestion("SHORT_TEXT")],
    };
    let definition = changed;
    let revision = 2;
    let savedSnapshot = JSON.stringify(baseline);
    const saved: Array<[string, number]> = [];
    const coordinator = createAutosaveCoordinator({
      debounceMs: 0,
      retryDelaysMs: [],
      getSnapshot: () => ({
        definition,
        serialized: JSON.stringify(definition),
        revision,
        dirty: JSON.stringify(definition) !== savedSnapshot,
        blocked: false,
      }),
      save: async (sent, expected) => {
        saved.push([JSON.stringify(sent), expected]);
        return saved.length === 1
          ? first.promise
          : { ok: true as const, revision: 4 };
      },
      onScheduled: vi.fn(),
      onSaving: vi.fn(),
      onRetrying: vi.fn(),
      onSaved: (sent, nextRevision) => {
        revision = nextRevision;
        savedSnapshot = JSON.stringify(sent);
      },
      onError: vi.fn(),
      onConflict: vi.fn(),
    });

    coordinator.schedule();
    await vi.advanceTimersByTimeAsync(0);
    expect(saved).toHaveLength(1);

    definition = baseline;
    coordinator.schedule();
    expect(saved).toHaveLength(1);
    first.resolve({ ok: true, revision: 3 });
    await vi.advanceTimersByTimeAsync(0);

    expect(saved).toEqual([
      [JSON.stringify(changed), 2],
      [JSON.stringify(baseline), 3],
    ]);
    expect(savedSnapshot).toBe(JSON.stringify(baseline));
    expect(revision).toBe(4);
    coordinator.dispose();
  });
});
