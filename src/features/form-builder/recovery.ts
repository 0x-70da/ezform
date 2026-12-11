import { z } from "zod";
import {
  formDefinitionSchema,
  migrateFormDefinition,
  type FormDefinition,
} from "@/lib/form-definition";

export const BUILDER_RECOVERY_VERSION = 1;
export const BUILDER_RECOVERY_MAX_BYTES = 1_048_576;
export const BUILDER_RECOVERY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const recoveryMetadataSchema = z.object({
  version: z.literal(BUILDER_RECOVERY_VERSION),
  userId: z.string().min(1).max(200),
  formId: z.string().uuid(),
  baseRevision: z.number().int().nonnegative(),
  savedAt: z.number().int().nonnegative(),
});

export type BuilderRecoveryRecord = z.infer<typeof recoveryMetadataSchema> & {
  definition: FormDefinition;
};

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function builderRecoveryKey(userId: string, formId: string) {
  return `formflow:builder-recovery:v${BUILDER_RECOVERY_VERSION}:${encodeURIComponent(userId)}:${formId}`;
}

export function serializeRecoveryRecord(
  record: BuilderRecoveryRecord,
  now = Date.now(),
): string | null {
  const metadata = recoveryMetadataSchema.safeParse(record);
  const definition = formDefinitionSchema.safeParse(record.definition);
  if (!metadata.success || !definition.success || record.savedAt > now)
    return null;
  const serialized = JSON.stringify({
    ...metadata.data,
    definition: definition.data,
  });
  return new TextEncoder().encode(serialized).byteLength <=
    BUILDER_RECOVERY_MAX_BYTES
    ? serialized
    : null;
}

export function parseRecoveryRecord(
  raw: string,
  expected: { userId: string; formId: string; now?: number },
): BuilderRecoveryRecord | null {
  if (new TextEncoder().encode(raw).byteLength > BUILDER_RECOVERY_MAX_BYTES)
    return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const value = parsed as Record<string, unknown>;
    const metadata = recoveryMetadataSchema.safeParse(value);
    // Recovered documents may still use an older schema version; migrate
    // them to the current shape instead of discarding the draft outright.
    let definition: FormDefinition;
    try {
      definition = migrateFormDefinition(value.definition);
    } catch {
      return null;
    }
    const now = expected.now ?? Date.now();
    if (
      !metadata.success ||
      metadata.data.userId !== expected.userId ||
      metadata.data.formId !== expected.formId ||
      metadata.data.savedAt > now ||
      now - metadata.data.savedAt > BUILDER_RECOVERY_MAX_AGE_MS
    ) {
      return null;
    }
    return { ...metadata.data, definition };
  } catch {
    return null;
  }
}

export function readRecoveryRecord(
  storage: StorageLike,
  key: string,
  expected: { userId: string; formId: string; now?: number },
): BuilderRecoveryRecord | null {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    const record = parseRecoveryRecord(raw, expected);
    if (!record) storage.removeItem(key);
    return record;
  } catch {
    return null;
  }
}

export function writeRecoveryRecord(
  storage: StorageLike,
  key: string,
  record: BuilderRecoveryRecord,
): boolean {
  try {
    const serialized = serializeRecoveryRecord(record);
    if (!serialized) return false;
    storage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

export function removeRecoveryRecord(storage: StorageLike, key: string) {
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
