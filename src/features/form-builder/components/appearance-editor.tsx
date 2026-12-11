"use client";

import { AlertCircle, CheckCircle, Contrast, Palette } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  calculateContrastRatio,
  getThemeContrastIssues,
  themePresetV2Values,
  type FormDefinition,
  type ThemeContent,
  type ThemePresetV2,
} from "@/lib/form-definition";

type Theme = FormDefinition["theme"];

const presetLabels: Record<ThemePresetV2, string> = {
  light: "Light",
  dark: "Dark",
  minimal: "Minimal",
  modern: "Modern",
  professional: "Professional",
  custom: "Custom",
};

const presetDescriptions: Record<ThemePresetV2, string> = {
  light: "Clean light theme with teal accents",
  dark: "Dark theme with strong light-on-dark contrast",
  minimal: "Minimal design with neutral tones",
  modern: "Contemporary with indigo and violet accents",
  professional: "Business-focused with blue tones",
  custom: "Your edited theme",
};

const fontFamilyOptions = [
  { value: "system", label: "System UI" },
  { value: "serif", label: "Serif" },
  { value: "sans", label: "Sans Serif" },
  { value: "mono", label: "Monospace" },
] as const;

const fontScaleOptions = [
  { value: "compact", label: "Compact" },
  { value: "standard", label: "Standard" },
  { value: "large", label: "Large" },
] as const;

const buttonStyleOptions = [
  { value: "solid", label: "Solid" },
  { value: "outline", label: "Outline" },
  { value: "pill", label: "Pill" },
] as const;

const borderRadiusOptions = [
  { value: "none", label: "None" },
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
] as const;

const inputStyleOptions = [
  { value: "underline", label: "Underline" },
  { value: "outline", label: "Outline" },
  { value: "filled", label: "Filled" },
] as const;

const progressStyleOptions = [
  { value: "bar", label: "Bar" },
  { value: "steps", label: "Steps" },
  { value: "minimal", label: "Minimal" },
] as const;

const fontStacks: Record<Theme["fontFamily"], string> = {
  system: "ui-sans-serif, system-ui, sans-serif",
  serif: 'Georgia, "Times New Roman", serif',
  sans: '"Helvetica Neue", Arial, ui-sans-serif, sans-serif',
  mono: 'ui-monospace, "SF Mono", Menlo, monospace',
};

const fontSizes: Record<Theme["fontScale"], string> = {
  compact: "0.875rem",
  standard: "1rem",
  large: "1.125rem",
};

const radiusValues: Record<Theme["borderRadius"], string> = {
  none: "0",
  small: "0.25rem",
  medium: "0.5rem",
  large: "0.75rem",
};

interface AppearanceEditorProps {
  definition: FormDefinition;
  disabled: boolean;
  onThemeChange: (theme: ThemeContent, groupKey?: string) => void;
  onPresetApply: (preset: ThemePresetV2) => void;
}

function ContrastNote({
  id,
  ratio,
  minimum,
  label,
}: {
  id: string;
  ratio: number;
  minimum: number;
  label: string;
}) {
  const failing = ratio < minimum;
  return (
    <p
      id={id}
      className={`text-xs ${failing ? "text-destructive" : "text-muted-foreground"}`}
    >
      <Contrast aria-hidden="true" className="mr-1 inline size-3" />
      {label} contrast: {ratio.toFixed(2)}:1
      {failing
        ? ` — below the ${minimum === 4.5 ? "WCAG AA 4.5:1" : `${minimum}:1`} minimum`
        : ""}
    </p>
  );
}

function SectionHeading({ children }: { children: string }) {
  return (
    <div className="flex items-center gap-3">
      <h3 className="text-sm font-medium">{children}</h3>
      <Separator className="flex-1" />
    </div>
  );
}

function ColorField({
  id,
  label,
  value,
  contrastId,
  ratio,
  minimum,
  contrastLabel,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  contrastId?: string;
  ratio?: number;
  minimum?: number;
  contrastLabel?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-3">
        <Input
          id={id}
          type="color"
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          disabled={disabled}
          className="h-10 w-14 shrink-0 cursor-pointer p-1"
          aria-describedby={contrastId}
        />
        <span className="min-w-0 font-mono text-sm break-all">{value}</span>
      </div>
      {contrastId && ratio !== undefined && minimum !== undefined && (
        <ContrastNote
          id={contrastId}
          ratio={ratio}
          minimum={minimum}
          label={contrastLabel ?? label}
        />
      )}
    </div>
  );
}

function SelectField({
  id,
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        disabled={disabled}
        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function AppearanceEditor({
  definition,
  disabled,
  onThemeChange,
  onPresetApply,
}: AppearanceEditorProps) {
  const theme = definition.theme;
  const issues = getThemeContrastIssues(theme);
  const issueFor = (field: "textColor" | "primaryColor" | "secondaryColor") =>
    issues.find((issue) => issue.field === field);

  const textRatio = calculateContrastRatio(
    theme.textColor,
    theme.backgroundColor,
  );
  const primaryRatio = calculateContrastRatio(
    theme.primaryColor,
    theme.backgroundColor,
  );
  const secondaryRatio = calculateContrastRatio(
    theme.secondaryColor,
    theme.backgroundColor,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palette aria-hidden="true" />
          <h2>Appearance</h2>
        </CardTitle>
        <CardDescription>
          Choose a preset or fine-tune colors and styles. Changes save with the
          form definition through autosave.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        <section className="grid gap-3" aria-labelledby="appearance-presets">
          <div>
            <h3 id="appearance-presets" className="text-sm font-medium">
              Theme presets
            </h3>
            <p className="text-xs text-muted-foreground">
              Applying a preset replaces all appearance settings in one step.
              Editing any setting afterwards switches the theme to Custom.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {themePresetV2Values.map((preset) => {
              const selected = theme.preset === preset;
              return (
                <Button
                  key={preset}
                  type="button"
                  variant={selected ? "default" : "outline"}
                  className="h-auto min-h-16 w-full justify-start gap-3 py-3 text-left whitespace-normal"
                  onClick={() => onPresetApply(preset)}
                  disabled={disabled}
                  aria-pressed={selected}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {presetLabels[preset]}
                    </span>
                    <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                      {presetDescriptions[preset]}
                    </span>
                  </span>
                  {selected ? (
                    <CheckCircle aria-hidden="true" className="shrink-0" />
                  ) : null}
                </Button>
              );
            })}
          </div>
        </section>

        <SectionHeading>Color palette</SectionHeading>

        <section
          className="grid gap-4 sm:grid-cols-2"
          aria-label="Theme colors"
        >
          <ColorField
            id="primary-color"
            label="Primary color"
            value={theme.primaryColor}
            contrastId="primary-color-contrast"
            ratio={primaryRatio}
            minimum={3}
            disabled={disabled}
            onChange={(value) =>
              onThemeChange(
                { primaryColor: value, preset: "custom" },
                "theme:primaryColor",
              )
            }
          />
          <ColorField
            id="secondary-color"
            label="Secondary color"
            value={theme.secondaryColor}
            contrastId="secondary-color-contrast"
            ratio={secondaryRatio}
            minimum={3}
            disabled={disabled}
            onChange={(value) =>
              onThemeChange(
                { secondaryColor: value, preset: "custom" },
                "theme:secondaryColor",
              )
            }
          />
          <ColorField
            id="background-color"
            label="Background color"
            value={theme.backgroundColor}
            disabled={disabled}
            onChange={(value) =>
              onThemeChange(
                { backgroundColor: value, preset: "custom" },
                "theme:backgroundColor",
              )
            }
          />
          <ColorField
            id="text-color"
            label="Text color"
            value={theme.textColor}
            contrastId="text-color-contrast"
            ratio={textRatio}
            minimum={4.5}
            disabled={disabled}
            onChange={(value) =>
              onThemeChange(
                { textColor: value, preset: "custom" },
                "theme:textColor",
              )
            }
          />
        </section>

        <SectionHeading>Typography and style</SectionHeading>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SelectField
            id="font-family"
            label="Font family"
            value={theme.fontFamily}
            options={fontFamilyOptions}
            disabled={disabled}
            onChange={(value) =>
              onThemeChange(
                {
                  fontFamily: value as Theme["fontFamily"],
                  preset: "custom",
                },
                "theme:fontFamily",
              )
            }
          />
          <SelectField
            id="font-scale"
            label="Type scale"
            value={theme.fontScale}
            options={fontScaleOptions}
            disabled={disabled}
            onChange={(value) =>
              onThemeChange(
                { fontScale: value as Theme["fontScale"], preset: "custom" },
                "theme:fontScale",
              )
            }
          />
          <SelectField
            id="button-style"
            label="Button style"
            value={theme.buttonStyle}
            options={buttonStyleOptions}
            disabled={disabled}
            onChange={(value) =>
              onThemeChange(
                {
                  buttonStyle: value as Theme["buttonStyle"],
                  preset: "custom",
                },
                "theme:buttonStyle",
              )
            }
          />
          <SelectField
            id="border-radius"
            label="Corner radius"
            value={theme.borderRadius}
            options={borderRadiusOptions}
            disabled={disabled}
            onChange={(value) =>
              onThemeChange(
                {
                  borderRadius: value as Theme["borderRadius"],
                  preset: "custom",
                },
                "theme:borderRadius",
              )
            }
          />
          <SelectField
            id="input-style"
            label="Input style"
            value={theme.inputStyle}
            options={inputStyleOptions}
            disabled={disabled}
            onChange={(value) =>
              onThemeChange(
                { inputStyle: value as Theme["inputStyle"], preset: "custom" },
                "theme:inputStyle",
              )
            }
          />
          <SelectField
            id="progress-style"
            label="Progress style"
            value={theme.progressStyle}
            options={progressStyleOptions}
            disabled={disabled}
            onChange={(value) =>
              onThemeChange(
                {
                  progressStyle: value as Theme["progressStyle"],
                  preset: "custom",
                },
                "theme:progressStyle",
              )
            }
          />
        </section>

        <SectionHeading>Theme sample</SectionHeading>
        <ThemeSample theme={theme} />

        {issues.length > 0 ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Contrast issues prevent saving</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-5">
                {issueFor("textColor") ? (
                  <li>
                    Text on background:{" "}
                    {issueFor("textColor")!.ratio.toFixed(2)}:1 (requires 4.5:1)
                  </li>
                ) : null}
                {issueFor("primaryColor") ? (
                  <li>
                    Primary on background:{" "}
                    {issueFor("primaryColor")!.ratio.toFixed(2)}:1 (requires
                    3:1)
                  </li>
                ) : null}
                {issueFor("secondaryColor") ? (
                  <li>
                    Secondary on background:{" "}
                    {issueFor("secondaryColor")!.ratio.toFixed(2)}:1 (requires
                    3:1)
                  </li>
                ) : null}
              </ul>
              <span className="mt-1 block">
                Adjust the colors above to meet the minimum ratios. Autosave is
                paused until the theme is valid again.
              </span>
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}

function ThemeSample({ theme }: { theme: Theme }) {
  const fontFamily = fontStacks[theme.fontFamily];
  const fontSize = fontSizes[theme.fontScale];
  const radius = radiusValues[theme.borderRadius];

  return (
    <div
      className="flex flex-col gap-3 rounded-lg border p-4"
      style={{
        backgroundColor: theme.backgroundColor,
        borderColor: theme.primaryColor,
        borderRadius: radius,
        color: theme.textColor,
        fontFamily,
        fontSize,
      }}
      role="group"
      aria-label="Theme sample"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="h-2 w-24"
          style={{
            backgroundColor: theme.primaryColor,
            borderRadius: theme.progressStyle === "steps" ? "0" : radius,
            opacity: theme.progressStyle === "minimal" ? 0.4 : 1,
          }}
          aria-hidden="true"
        />
        <span className="text-xs opacity-70">Sample progress</span>
      </div>
      <h3 className="text-lg font-semibold">Sample heading</h3>
      <p className="opacity-80">
        This sample text shows the selected typography and palette. It is a
        static preview only.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled
          style={{
            backgroundColor:
              theme.buttonStyle === "outline"
                ? "transparent"
                : theme.primaryColor,
            border: `1px solid ${theme.primaryColor}`,
            borderRadius: theme.buttonStyle === "pill" ? "9999px" : radius,
            color:
              theme.buttonStyle === "outline"
                ? theme.primaryColor
                : theme.backgroundColor,
            fontFamily,
            padding: "0.5rem 1rem",
          }}
        >
          Sample button
        </button>
        <input
          type="text"
          disabled
          placeholder="Sample input"
          aria-label="Sample input (not interactive)"
          style={{
            backgroundColor:
              theme.inputStyle === "filled"
                ? `${theme.primaryColor}1a`
                : "transparent",
            border: "1px solid transparent",
            borderBottom:
              theme.inputStyle === "underline"
                ? `2px solid ${theme.primaryColor}`
                : undefined,
            borderColor:
              theme.inputStyle === "underline" ? undefined : theme.primaryColor,
            borderRadius: theme.inputStyle === "underline" ? "0" : radius,
            color: theme.textColor,
            fontFamily,
            padding: "0.5rem",
          }}
        />
      </div>
    </div>
  );
}
