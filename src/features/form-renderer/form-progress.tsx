import {
  getThemeBorderRadius,
  type FormDefinition,
} from "@/lib/form-definition";

type Theme = FormDefinition["theme"];

/**
 * Shared progress indicator for conversational surfaces (public renderer
 * and authenticated preview). `value` counts completed/current questions
 * on a 0..max scale; the label is supplied by the caller.
 */
export function FormProgress({
  theme,
  value,
  max,
  label,
  showLabel = true,
  thin = false,
}: {
  theme: Theme;
  value: number;
  max: number;
  label: string;
  showLabel?: boolean;
  thin?: boolean;
}) {
  const radius = getThemeBorderRadius(theme.borderRadius);
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="flex flex-col gap-2">
      <div
        role="progressbar"
        aria-label="Form progress"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className={`${thin ? "h-1" : "h-2"} w-full overflow-hidden`}
        style={{
          backgroundColor: `${theme.textColor}26`,
          borderRadius: radius,
        }}
      >
        <div
          className="h-full transition-[width]"
          style={{
            backgroundColor: theme.primaryColor,
            borderRadius: radius,
            width: `${pct}%`,
          }}
        />
      </div>
      {showLabel ? <p className="text-sm opacity-80">{label}</p> : null}
    </div>
  );
}
