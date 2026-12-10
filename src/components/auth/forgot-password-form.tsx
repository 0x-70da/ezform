"use client";

import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import { requestPasswordResetSchema } from "@/lib/auth-schemas";
import { FormField, FormStatus, submitButtonClass } from "./form-field";

export function ForgotPasswordForm() {
  const [status, setStatus] = useState<{
    message: string;
    variant: "error" | "success";
  } | null>(null);
  const form = useForm({
    resolver: zodResolver(requestPasswordResetSchema),
    defaultValues: { email: "" },
  });

  const requestReset = form.handleSubmit(async ({ email }) => {
    setStatus(null);
    try {
      const { error } = await authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setStatus(
        error
          ? {
              message: getAuthErrorMessage(
                error,
                "We couldn't process that request. Try again later.",
              ),
              variant: "error",
            }
          : {
              message:
                "If an account exists for this address, password reset instructions will be sent.",
              variant: "success",
            },
      );
    } catch {
      setStatus({
        message: "We couldn't process that request. Try again later.",
        variant: "error",
      });
    }
  });

  return (
    <form
      method="post"
      noValidate
      onSubmit={requestReset}
      className="space-y-5"
    >
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        required
        {...form.register("email")}
        error={form.formState.errors.email?.message}
      />
      {status ? (
        <FormStatus variant={status.variant}>{status.message}</FormStatus>
      ) : null}
      <button
        type="submit"
        disabled={form.formState.isSubmitting}
        className={submitButtonClass}
      >
        {form.formState.isSubmitting ? "Sending…" : "Send reset instructions"}
      </button>
      <p className="text-center text-sm">
        <Link
          href="/login"
          className="font-medium text-emerald-800 underline-offset-4 hover:underline"
        >
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
