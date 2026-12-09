import { CURRENT_SCHEMA_VERSION } from "./constants";
import { formDefinitionSchema, type FormDefinition } from "./schema";

export class InvalidFormDefinitionError extends Error {
  constructor() {
    super("The form definition is invalid.");
    this.name = "InvalidFormDefinitionError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Parse persisted or incoming JSON into the current definition shape.
 *
 * Reads migrate in memory only. A future schema version gets an additive case
 * here that upgrades older documents before the current schema validates them.
 */
export function migrateFormDefinition(value: unknown): FormDefinition {
  let candidate = value;

  if (typeof candidate === "string") {
    try {
      candidate = JSON.parse(candidate) as unknown;
    } catch {
      throw new InvalidFormDefinitionError();
    }
  }

  if (!isRecord(candidate)) throw new InvalidFormDefinitionError();

  if (candidate.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    throw new InvalidFormDefinitionError();
  }

  const parsed = formDefinitionSchema.safeParse(candidate);
  if (!parsed.success) throw new InvalidFormDefinitionError();
  return parsed.data;
}
