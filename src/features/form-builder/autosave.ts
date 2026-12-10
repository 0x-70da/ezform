import type { FormDefinition } from "@/lib/form-definition";

export const BUILDER_AUTOSAVE_DELAY_MS = 800;
export const BUILDER_AUTOSAVE_RETRY_DELAYS_MS = [1_000, 2_000, 4_000] as const;

export type SaveActionResult =
  { ok: true; revision: number } | { ok: false; code: string; message: string };

type AutosaveSnapshot = {
  definition: FormDefinition;
  serialized: string;
  revision: number;
  dirty: boolean;
  blocked: boolean;
};

type AutosaveCoordinatorOptions = {
  getSnapshot: () => AutosaveSnapshot;
  save: (
    definition: FormDefinition,
    expectedRevision: number,
  ) => Promise<SaveActionResult>;
  onSaving: () => void;
  onScheduled: () => void;
  onRetrying: () => void;
  onSaved: (definition: FormDefinition, revision: number) => void;
  onError: (message: string) => void;
  onConflict: (message: string) => void;
  debounceMs?: number;
  retryDelaysMs?: readonly number[];
};

export function createAutosaveCoordinator(options: AutosaveCoordinatorOptions) {
  const debounceMs = options.debounceMs ?? BUILDER_AUTOSAVE_DELAY_MS;
  const retryDelays = options.retryDelaysMs ?? BUILDER_AUTOSAVE_RETRY_DELAYS_MS;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let inFlight = false;
  let inFlightSerialized: string | undefined;
  let pendingRun = false;
  let disposed = false;
  let automaticRetries = 0;

  function clearTimers() {
    if (debounceTimer) clearTimeout(debounceTimer);
    if (retryTimer) clearTimeout(retryTimer);
    debounceTimer = undefined;
    retryTimer = undefined;
  }

  function schedule(delay = debounceMs) {
    if (disposed) return;
    const latest = options.getSnapshot();
    if (latest.blocked) return;
    if (inFlight) {
      if (latest.serialized !== inFlightSerialized) pendingRun = true;
      return;
    }
    if (!latest.dirty) return;
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = undefined;
    }
    if (debounceTimer) clearTimeout(debounceTimer);
    options.onScheduled();
    debounceTimer = setTimeout(() => {
      debounceTimer = undefined;
      void flush();
    }, delay);
  }

  async function flush() {
    if (disposed) return;
    const submitted = options.getSnapshot();
    if (!submitted.dirty || submitted.blocked) return;
    if (inFlight) {
      pendingRun = true;
      return;
    }
    inFlight = true;
    try {
      let next = submitted;
      while (!next.blocked) {
        inFlightSerialized = next.serialized;
        options.onSaving();
        const result = await options.save(next.definition, next.revision);
        if (disposed) return;
        if (result.ok) {
          automaticRetries = 0;
          options.onSaved(next.definition, result.revision);
          const latest = options.getSnapshot();
          if (latest.serialized !== next.serialized && !latest.blocked) {
            next = latest;
            continue;
          }
        } else if (result.code === "CONFLICT") {
          clearTimers();
          options.onConflict(result.message);
        } else {
          clearTimers();
          options.onError(result.message);
        }
        break;
      }
    } catch {
      if (disposed) return;
      const retryDelay = retryDelays[automaticRetries];
      if (retryDelay !== undefined) {
        automaticRetries += 1;
        options.onRetrying();
        retryTimer = setTimeout(() => {
          retryTimer = undefined;
          void flush();
        }, retryDelay);
      } else {
        options.onError(
          "Autosave failed. Your local draft is still available; retry when you are ready.",
        );
      }
    } finally {
      inFlight = false;
      inFlightSerialized = undefined;
      if (pendingRun && !disposed && !retryTimer) {
        pendingRun = false;
        schedule(0);
      }
    }
  }

  return {
    schedule,
    retry() {
      automaticRetries = 0;
      schedule(0);
    },
    dispose() {
      disposed = true;
      pendingRun = false;
      clearTimers();
    },
  };
}
