"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import { resetPasswordSchema } from "@/lib/auth-schemas";
import { FormField, FormStatus, submitButtonClass } from "./form-field";

export function ResetPasswordForm({ token }: { token?: string }) {
  const [status, setStatus] = useState<{
    message: string;
    variant: "error" | "success";
  } | null>(
    token
      ? null
      : {
          message: "This password reset link is invalid or has expired.",
          variant: "error",
        },
  );
  const form = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const resetPassword = form.handleSubmit(async ({ password }) => {
    if (!token) {
      setStatus({
        message: "This password reset link is invalid or has expired.",
        variant: "error",
      });
      return;
    }

    setStatus(null);
    try {
      const { error } = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      setStatus(
        error
          ? {
              message: getAuthErrorMessage(
                error,
                "This password reset link is invalid or has expired.",
              ),
              variant: "error",
            }
          : {
              message:
                "Your password has been updated. Sign in with your new password.",
              variant: "success",
            },
      );
    } catch {
      setStatus({
        message: "We couldn't reset your password. Request a new link.",
        variant: "error",
      });
    }
  });

  return (
    <form
      method="post"
      noValidate
      onSubmit={resetPassword}
      className="space-y-5"
    >
      <FormField
        label="New password"
        type="password"
        autoComplete="new-password"
        minLength={12}
        maxLength={128}
        required
        disabled={!token}
        {...form.register("password")}
        error={form.formState.errors.password?.message}
      />
      <FormField
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        required
        disabled={!token}
        {...form.register("confirmPassword")}
        error={form.formState.errors.confirmPassword?.message}
      />
      {status ? (
        <FormStatus variant={status.variant}>{status.message}</FormStatus>
      ) : null}
      <button
        type="submit"
        disabled={!token || form.formState.isSubmitting}
        className={submitButtonClass}
      >
        {form.formState.isSubmitting ? "Updating password…" : "Update password"}
      </button>
      {status?.variant === "success" ? (
        <p className="text-center text-sm">
          <Link
            href="/login"
            className="font-medium text-emerald-800 underline-offset-4 hover:underline"
          >
            Continue to sign in
          </Link>
        </p>
      ) : null}
    </form>
  );
}
