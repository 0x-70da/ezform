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

function migrateV1ToV2(v1: Record<string, unknown>): Record<string, unknown> {
  const theme = v1.theme as Record<string, unknown> | undefined;
  const migratedTheme: Record<string, unknown> = {
    preset: "custom",
    primaryColor: "#ea580c",
    secondaryColor: "#c2410c",
    backgroundColor: "#ffffff",
    textColor: "#1c1917",
    fontFamily: "system",
    fontScale: "standard",
    buttonStyle: "solid",
    borderRadius: "medium",
    inputStyle: "outline",
    progressStyle: "bar",
  };

  if (theme) {
    if (typeof theme.preset === "string") {
      const preset = theme.preset;
      if (preset === "default") {
        migratedTheme.preset = "light";
      } else if (
        ["light", "dark", "minimal", "modern", "professional"].includes(preset)
      ) {
        migratedTheme.preset = preset;
      } else {
        migratedTheme.preset = "custom";
      }
    }
    if (typeof theme.primaryColor === "string") {
      migratedTheme.primaryColor = theme.primaryColor;
    }
    if (typeof theme.backgroundColor === "string") {
      migratedTheme.backgroundColor = theme.backgroundColor;
    }
    if (typeof theme.textColor === "string") {
      migratedTheme.textColor = theme.textColor;
    }
  }

  return {
    ...v1,
    schemaVersion: 2,
    theme: migratedTheme,
  };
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

  let record: Record<string, unknown> = candidate;
  // Handle v1 to v2 migration
  if (record.schemaVersion === 1) {
    record = migrateV1ToV2(record);
  }

  if (record.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    throw new InvalidFormDefinitionError();
  }

  const parsed = formDefinitionSchema.safeParse(record);
  if (!parsed.success) throw new InvalidFormDefinitionError();
  return parsed.data;
}
