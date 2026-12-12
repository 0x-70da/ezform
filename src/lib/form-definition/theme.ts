import type { ThemePresetV2 } from "./question-registry";
import type { FormDefinitionTheme } from "./schema";

/**
 * Built-in appearance presets for the v2 theme contract. Every preset must
 * pass the shared contrast rules enforced by the definition schema:
 * text on background at WCAG AA 4.5:1, and the primary/secondary accent
 * colors on background at 3:1 for UI elements.
 */
export const themePresetDefinitions: Record<
  ThemePresetV2,
  FormDefinitionTheme
> = {
  light: {
    preset: "light",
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
  },
  dark: {
    preset: "dark",
    primaryColor: "#f97316",
    secondaryColor: "#fb923c",
    backgroundColor: "#000000",
    textColor: "#fafafa",
    fontFamily: "system",
    fontScale: "standard",
    buttonStyle: "solid",
    borderRadius: "medium",
    inputStyle: "outline",
    progressStyle: "bar",
  },
  minimal: {
    preset: "minimal",
    primaryColor: "#334155",
    secondaryColor: "#64748b",
    backgroundColor: "#ffffff",
    textColor: "#1e293b",
    fontFamily: "sans",
    fontScale: "standard",
    buttonStyle: "outline",
    borderRadius: "none",
    inputStyle: "underline",
    progressStyle: "minimal",
  },
  modern: {
    preset: "modern",
    primaryColor: "#6366f1",
    secondaryColor: "#8b5cf6",
    backgroundColor: "#fafafa",
    textColor: "#111827",
    fontFamily: "sans",
    fontScale: "standard",
    buttonStyle: "pill",
    borderRadius: "large",
    inputStyle: "filled",
    progressStyle: "steps",
  },
  professional: {
    preset: "professional",
    primaryColor: "#1e40af",
    secondaryColor: "#3b82f6",
    backgroundColor: "#ffffff",
    textColor: "#111827",
    fontFamily: "serif",
    fontScale: "large",
    buttonStyle: "solid",
    borderRadius: "small",
    inputStyle: "outline",
    progressStyle: "bar",
  },
  custom: {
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
  },
};

const FONT_STACKS: Record<FormDefinitionTheme["fontFamily"], string> = {
  system: "ui-sans-serif, system-ui, sans-serif",
  serif: 'Georgia, "Times New Roman", serif',
  sans: '"Helvetica Neue", Arial, ui-sans-serif, sans-serif',
  mono: 'ui-monospace, "SF Mono", Menlo, monospace',
};

const FONT_SIZES: Record<FormDefinitionTheme["fontScale"], string> = {
  compact: "0.875rem",
  standard: "1rem",
  large: "1.125rem",
};

const BORDER_RADII: Record<FormDefinitionTheme["borderRadius"], string> = {
  none: "0",
  small: "0.25rem",
  medium: "0.5rem",
  large: "0.75rem",
};

/** Allowlisted CSS font stack for a theme font-family choice. */
export function getThemeFontStack(
  fontFamily: FormDefinitionTheme["fontFamily"],
): string {
  return FONT_STACKS[fontFamily];
}

/** Allowlisted base font size for a theme type-scale choice. */
export function getThemeFontSize(
  scale: FormDefinitionTheme["fontScale"],
): string {
  return FONT_SIZES[scale];
}

/** Allowlisted corner radius for a theme border-radius choice. */
export function getThemeBorderRadius(
  radius: FormDefinitionTheme["borderRadius"],
): string {
  return BORDER_RADII[radius];
}

export function parseHexColor(
  color: string,
): { r: number; g: number; b: number } | null {
  const match = color.match(
    /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/,
  );
  if (!match) return null;
  return {
    r: parseInt(match[1]!, 16),
    g: parseInt(match[2]!, 16),
    b: parseInt(match[3]!, 16),
  };
}

export function relativeLuminance({
  r,
  g,
  b,
}: {
  r: number;
  g: number;
  b: number;
}): number {
  const srgb = [r, g, b].map((value) => {
    const channel = value / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0]! + 0.7152 * srgb[1]! + 0.0722 * srgb[2]!;
}

/** WCAG 2.x contrast ratio between two `#RRGGBB` colors. Returns 0 for malformed input. */
export function calculateContrastRatio(
  foreground: string,
  background: string,
): number {
  const fg = parseHexColor(foreground);
  const bg = parseHexColor(background);
  if (!fg || !bg) return 0;
  const fgLuminance = relativeLuminance(fg);
  const bgLuminance = relativeLuminance(bg);
  const lighter = Math.max(fgLuminance, bgLuminance);
  const darker = Math.min(fgLuminance, bgLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

export type ThemeContrastField =
  "textColor" | "primaryColor" | "secondaryColor";

export type ThemeContrastIssue = {
  field: ThemeContrastField;
  ratio: number;
  minimum: 4.5 | 3;
};

const CONTRAST_RULES: readonly {
  field: ThemeContrastField;
  minimum: 4.5 | 3;
}[] = [
  { field: "textColor", minimum: 4.5 },
  { field: "primaryColor", minimum: 3 },
  { field: "secondaryColor", minimum: 3 },
];

/**
 * Returns every foreground/background pair that fails the theme contrast
 * rules. An empty result means the theme is safe to save.
 */
export function getThemeContrastIssues(
  theme: FormDefinitionTheme,
): ThemeContrastIssue[] {
  const issues: ThemeContrastIssue[] = [];
  for (const rule of CONTRAST_RULES) {
    const ratio = calculateContrastRatio(
      theme[rule.field],
      theme.backgroundColor,
    );
    if (ratio < rule.minimum) {
      issues.push({ field: rule.field, ratio, minimum: rule.minimum });
    }
  }
  return issues;
}
