"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import { signUpSchema } from "@/lib/auth-schemas";
import { getInvitationCallback } from "@/lib/workspace-invitation";
import { FormField, FormStatus, submitButtonClass } from "./form-field";

export function RegisterForm({
  callbackURL = "/dashboard",
}: {
  callbackURL?: string;
}) {
  const [isReady, setIsReady] = useState(false);
  const [status, setStatus] = useState<{
    message: string;
    variant: "error" | "info";
  } | null>(null);
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  useEffect(() => setIsReady(true), []);

  const register = form.handleSubmit(async ({ name, email, password }) => {
    setStatus(null);
    try {
      const destination = getInvitationCallback(callbackURL);
      const afterVerification = destination.startsWith("/invitations/accept")
        ? destination
        : "/verify-email?status=verified";
      const { error } = await authClient.signUp.email({
        name,
        email,
        password,
        callbackURL: `${window.location.origin}${afterVerification}`,
      });
      setStatus(
        error
          ? {
              message: getAuthErrorMessage(
                error,
                "We couldn't create your account. Check your details and try again.",
              ),
              variant: "error",
            }
          : {
              message:
                "If an account can be created with these details, we'll send verification instructions. If you already have an account, please sign in.",
              variant: "info",
            },
      );
    } catch {
      setStatus({
        message:
          "We couldn't create your account. Check your details and try again.",
        variant: "error",
      });
    }
  });

  return (
    <form method="post" noValidate onSubmit={register} className="space-y-5">
      <FormField
        label="Full name"
        type="text"
        autoComplete="name"
        maxLength={80}
        required
        {...form.register("name")}
        error={form.formState.errors.name?.message}
      />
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
        autoComplete="new-password"
        minLength={12}
        maxLength={128}
        required
        {...form.register("password")}
        error={form.formState.errors.password?.message}
      />
      <FormField
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        required
        {...form.register("confirmPassword")}
        error={form.formState.errors.confirmPassword?.message}
      />
      {status ? (
        <FormStatus variant={status.variant}>{status.message}</FormStatus>
      ) : null}
      <button
        type="submit"
        disabled={!isReady || form.formState.isSubmitting}
        className={submitButtonClass}
      >
        {form.formState.isSubmitting ? "Creating account…" : "Create account"}
      </button>
      <p className="text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          href={
            getInvitationCallback(callbackURL).startsWith("/invitations/accept")
              ? `/login?callbackURL=${encodeURIComponent(getInvitationCallback(callbackURL))}`
              : "/login"
          }
          className="font-medium text-emerald-800 underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
