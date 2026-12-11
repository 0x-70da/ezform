import { describe, expect, it } from "vitest";
import {
  applyThemePreset,
  calculateContrastRatio,
  createEmptyFormDefinition,
  formDefinitionSchema,
  getThemeBorderRadius,
  getThemeContrastIssues,
  getThemeFontSize,
  getThemeFontStack,
  parseHexColor,
  themePresetDefinitions,
  themePresetV2Values,
  updateTheme,
} from ".";

describe("theme presets", () => {
  it("defines every preset value exactly once with matching preset markers", () => {
    expect(Object.keys(themePresetDefinitions).sort()).toEqual(
      [...themePresetV2Values].sort(),
    );
    for (const preset of themePresetV2Values) {
      expect(themePresetDefinitions[preset].preset).toBe(preset);
    }
  });

  it("makes every preset pass the definition schema and contrast rules", () => {
    for (const preset of themePresetV2Values) {
      const definition = applyThemePreset(createEmptyFormDefinition(), preset);
      expect(definition.theme.preset).toBe(preset);
      expect(formDefinitionSchema.safeParse(definition).success).toBe(true);
      expect(getThemeContrastIssues(definition.theme)).toEqual([]);
    }
  });

  it("applies a preset atomically without changing questions or settings", () => {
    const base = createEmptyFormDefinition();
    const dark = applyThemePreset(base, "dark");
    expect(dark.theme).toEqual(themePresetDefinitions.dark);
    expect(dark.settings).toEqual(base.settings);
    expect(dark.questions).toEqual(base.questions);
    expect(base.theme.preset).toBe("light");
  });

  it("matches the canonical empty definition's light preset", () => {
    expect(createEmptyFormDefinition().theme).toEqual(
      themePresetDefinitions.light,
    );
  });
});

describe("theme mutations", () => {
  it("updates only the requested fields immutably", () => {
    const base = createEmptyFormDefinition();
    const updated = updateTheme(base, {
      primaryColor: "#1e40af",
      preset: "custom",
    });
    expect(updated.theme.primaryColor).toBe("#1e40af");
    expect(updated.theme.preset).toBe("custom");
    expect(updated.theme.backgroundColor).toBe(base.theme.backgroundColor);
    expect(base.theme.primaryColor).toBe("#0f766e");
    expect(formDefinitionSchema.safeParse(updated).success).toBe(true);
  });

  it("keeps a low-contrast edit as a visible draft that the schema rejects", () => {
    const base = createEmptyFormDefinition();
    const updated = updateTheme(base, {
      textColor: "#ffffff",
      preset: "custom",
    });
    // The mutation does not throw, so the builder can show the bad state...
    expect(updated.theme.textColor).toBe("#ffffff");
    expect(getThemeContrastIssues(updated.theme)).toEqual([
      { field: "textColor", ratio: 1, minimum: 4.5 },
    ]);
    // ...but the canonical schema (and therefore the server) rejects it.
    expect(formDefinitionSchema.safeParse(updated).success).toBe(false);
  });

  it("rejects malformed colors and unsupported enum values", () => {
    const base = createEmptyFormDefinition();
    expect(
      formDefinitionSchema.safeParse({
        ...base,
        theme: { ...base.theme, primaryColor: "teal" },
      }).success,
    ).toBe(false);
    expect(
      formDefinitionSchema.safeParse({
        ...base,
        theme: { ...base.theme, fontFamily: "comic-sans" },
      }).success,
    ).toBe(false);
    expect(() => updateTheme(base, { primaryColor: "teal" })).toThrow();
  });
});

describe("contrast helpers", () => {
  it("computes the canonical black-on-white ratio of 21:1", () => {
    expect(calculateContrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(calculateContrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(calculateContrastRatio("#ffffff", "#ffffff")).toBe(1);
  });

  it("is case-insensitive and returns 0 for malformed colors", () => {
    expect(calculateContrastRatio("#FFFFFF", "#000000")).toBeCloseTo(21, 5);
    expect(parseHexColor("#0F766E")).toEqual({ r: 15, g: 118, b: 110 });
    expect(parseHexColor("teal")).toBeNull();
    expect(parseHexColor("#fff")).toBeNull();
    expect(calculateContrastRatio("teal", "#ffffff")).toBe(0);
  });

  it("flags text below 4.5:1 and accents below 3:1", () => {
    const base = createEmptyFormDefinition();
    expect(
      getThemeContrastIssues({ ...base.theme, textColor: "#94a3b8" }).map(
        (issue) => issue.field,
      ),
    ).toContain("textColor");
    expect(
      getThemeContrastIssues({ ...base.theme, primaryColor: "#5eead4" }).map(
        (issue) => issue.field,
      ),
    ).toContain("primaryColor");
    expect(
      getThemeContrastIssues({ ...base.theme, secondaryColor: "#99f6e4" }).map(
        (issue) => issue.field,
      ),
    ).toContain("secondaryColor");
  });
});

describe("theme style mappings", () => {
  it("maps every enum value to a non-empty allowlisted style", () => {
    for (const fontFamily of ["system", "serif", "sans", "mono"] as const) {
      expect(getThemeFontStack(fontFamily).length).toBeGreaterThan(0);
    }
    expect(getThemeFontStack("serif")).toContain("Georgia");
    for (const scale of ["compact", "standard", "large"] as const) {
      expect(getThemeFontSize(scale)).toMatch(/rem$/);
    }
    expect(getThemeBorderRadius("none")).toBe("0");
    expect(getThemeBorderRadius("large")).not.toBe(
      getThemeBorderRadius("small"),
    );
  });
});
