"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import { signInSchema } from "@/lib/auth-schemas";
import { getInvitationCallback } from "@/lib/workspace-invitation";
import { FormField, FormStatus, submitButtonClass } from "./form-field";

export function LoginForm({
  callbackURL = "/dashboard",
}: {
  callbackURL?: string;
}) {
  const [isResending, setIsResending] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [status, setStatus] = useState<{
    message: string;
    variant: "error" | "success";
  } | null>(null);
  const form = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => setIsReady(true), []);

  const signIn = form.handleSubmit(async ({ email, password }) => {
    setStatus(null);
    try {
      const { error } = await authClient.signIn.email({
        email,
        password,
        callbackURL: `${window.location.origin}${getInvitationCallback(callbackURL)}`,
      });
      if (error) {
        setStatus({
          message: getAuthErrorMessage(
            error,
            "We couldn't sign you in. Check your details and try again.",
          ),
          variant: "error",
        });
        return;
      }
      window.location.replace(getInvitationCallback(callbackURL));
    } catch {
      setStatus({
        message: "We couldn't reach the sign-in service. Try again.",
        variant: "error",
      });
    }
  });

  const resendVerification = async () => {
    const parsedEmail = signInSchema.shape.email.safeParse(
      form.getValues("email"),
    );
    if (!parsedEmail.success) {
      form.setError("email", {
        message: "Enter a valid email address first.",
      });
      return;
    }

    setStatus(null);
    setIsResending(true);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email: parsedEmail.data,
        callbackURL: `${window.location.origin}/verify-email?status=verified`,
      });
      setStatus(
        error
          ? {
              message: getAuthErrorMessage(
                error,
                "We couldn't send a verification email. Try again later.",
              ),
              variant: "error",
            }
          : {
              message:
                "If this address needs verification, a message will be sent.",
              variant: "success",
            },
      );
    } catch {
      setStatus({
        message: "We couldn't send a verification email. Try again later.",
        variant: "error",
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <form method="post" noValidate onSubmit={signIn} className="space-y-5">
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        required
        {...form.register("email")}
        error={form.formState.errors.email?.message}
      />
      <FormField
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        {...form.register("password")}
        error={form.formState.errors.password?.message}
      />
      <div className="-mt-2 flex justify-end">
        <Link
          href="/forgot-password"
          className="text-sm font-medium text-emerald-800 underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </div>
      {status ? (
        <FormStatus variant={status.variant}>{status.message}</FormStatus>
      ) : null}
      <button
        type="submit"
        disabled={!isReady || form.formState.isSubmitting}
        className={submitButtonClass}
      >
        {form.formState.isSubmitting ? "Signing in…" : "Sign in"}
      </button>
      <button
        type="button"
        disabled={form.formState.isSubmitting || isResending}
        onClick={resendVerification}
        className="w-full text-center text-sm font-medium text-slate-600 underline-offset-4 hover:text-slate-950 hover:underline disabled:opacity-60"
      >
        {isResending ? "Sending…" : "Resend verification email"}
      </button>
    </form>
  );
}
