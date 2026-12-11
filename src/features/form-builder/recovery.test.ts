import { describe, expect, it } from "vitest";
import { createEmptyFormDefinition } from "@/lib/form-definition";
import {
  BUILDER_RECOVERY_MAX_AGE_MS,
  BUILDER_RECOVERY_MAX_BYTES,
  builderRecoveryKey,
  parseRecoveryRecord,
  readRecoveryRecord,
  serializeRecoveryRecord,
  writeRecoveryRecord,
} from "./recovery";

const now = Date.now();
const record = {
  version: 1 as const,
  userId: "user-a",
  formId: "f1cfbcd1-c06d-4c54-929a-1e63b2792e01",
  baseRevision: 7,
  savedAt: now,
  definition: createEmptyFormDefinition(),
};

class MemoryStorage {
  values = new Map<string, string>();
  getItem(key: string) {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
  removeItem(key: string) {
    this.values.delete(key);
  }
}

describe("builder recovery", () => {
  it("round trips a versioned draft scoped to the expected user and form", () => {
    const serialized = serializeRecoveryRecord(record, now);
    expect(serialized).not.toBeNull();
    expect(
      parseRecoveryRecord(serialized!, {
        userId: record.userId,
        formId: record.formId,
        now,
      }),
    ).toEqual(record);
    expect(
      parseRecoveryRecord(serialized!, {
        userId: "other",
        formId: record.formId,
        now,
      }),
    ).toBeNull();
    expect(builderRecoveryKey(record.userId, record.formId)).toContain(
      encodeURIComponent(record.userId),
    );
  });

  it("rejects malformed, invalid, oversized, future, and expired records", () => {
    expect(
      parseRecoveryRecord("{", {
        userId: record.userId,
        formId: record.formId,
        now,
      }),
    ).toBeNull();
    const invalid = JSON.stringify({
      ...record,
      definition: { schemaVersion: 999 },
    });
    expect(
      parseRecoveryRecord(invalid, {
        userId: record.userId,
        formId: record.formId,
        now,
      }),
    ).toBeNull();
    expect(
      parseRecoveryRecord("x".repeat(BUILDER_RECOVERY_MAX_BYTES + 1), {
        userId: record.userId,
        formId: record.formId,
        now,
      }),
    ).toBeNull();
    expect(
      parseRecoveryRecord(JSON.stringify({ ...record, savedAt: now + 1 }), {
        userId: record.userId,
        formId: record.formId,
        now,
      }),
    ).toBeNull();
    expect(
      parseRecoveryRecord(
        JSON.stringify({
          ...record,
          savedAt: now - BUILDER_RECOVERY_MAX_AGE_MS - 1,
        }),
        { userId: record.userId, formId: record.formId, now },
      ),
    ).toBeNull();
  });

  it("removes invalid storage values and writes valid records", () => {
    const storage = new MemoryStorage();
    const key = builderRecoveryKey(record.userId, record.formId);
    storage.setItem(key, "invalid");
    expect(
      readRecoveryRecord(storage, key, {
        userId: record.userId,
        formId: record.formId,
        now,
      }),
    ).toBeNull();
    expect(storage.getItem(key)).toBeNull();
    expect(writeRecoveryRecord(storage, key, record)).toBe(true);
    expect(
      readRecoveryRecord(storage, key, {
        userId: record.userId,
        formId: record.formId,
        now,
      }),
    ).toEqual(record);
  });

  it("migrates a v1 definition in a recovery record to the current schema", () => {
    const current = createEmptyFormDefinition();
    const v1Record = {
      ...record,
      definition: {
        schemaVersion: 1,
        settings: current.settings,
        theme: {
          preset: "default",
          primaryColor: "#123456",
          backgroundColor: "#ffffff",
          textColor: "#0f172a",
        },
        welcomeScreen: current.welcomeScreen,
        questions: [],
        thankYouScreen: current.thankYouScreen,
      },
    };
    const parsed = parseRecoveryRecord(JSON.stringify(v1Record), {
      userId: record.userId,
      formId: record.formId,
      now,
    });
    expect(parsed?.definition.schemaVersion).toBe(2);
    expect(parsed?.definition.theme.primaryColor).toBe("#123456");
    expect(parsed?.definition.theme.preset).toBe("light");
    expect(parsed?.definition.theme.fontFamily).toBe("system");
  });
});
