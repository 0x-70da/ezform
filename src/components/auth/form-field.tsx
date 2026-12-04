import type { ComponentProps } from "react";

type FormFieldProps = ComponentProps<"input"> & {
  label: string;
  error?: string;
};

export function FormField({ label, error, id, ...props }: FormFieldProps) {
  const fieldId = id ?? props.name;
  const errorId = `${fieldId}-error`;

  return (
    <div className="space-y-1.5">
      <label htmlFor={fieldId} className="text-sm font-medium text-slate-800">
        {label}
      </label>
      <input
        {...props}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10 disabled:cursor-not-allowed disabled:bg-slate-100"
      />
      {error ? (
        <p id={errorId} className="text-sm text-rose-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormStatus({
  children,
  variant = "error",
}: {
  children: string;
  variant?: "error" | "info" | "success";
}) {
  return (
    <p
      role={variant === "error" ? "alert" : "status"}
      className={
        variant === "error"
          ? "rounded-xl bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
          : variant === "info"
            ? "rounded-xl bg-slate-100 px-3.5 py-3 text-sm text-slate-800"
            : "rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900"
      }
    >
      {children}
    </p>
  );
}

export const submitButtonClass =
  "inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-60";
