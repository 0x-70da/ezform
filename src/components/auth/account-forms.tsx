"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import { changePasswordSchema, updateProfileSchema } from "@/lib/auth-schemas";
import { FormField, FormStatus, submitButtonClass } from "./form-field";

type Status = { message: string; variant: "error" | "success" };

export function ProfileForm({ name }: { name: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const form = useForm({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name },
  });

  const updateProfile = form.handleSubmit(async ({ name: nextName }) => {
    setStatus(null);
    try {
      const { error } = await authClient.updateUser({ name: nextName });
      if (error) {
        setStatus({
          message: getAuthErrorMessage(
            error,
            "We couldn't update your profile. Try again.",
          ),
          variant: "error",
        });
        return;
      }
      setStatus({ message: "Your profile was updated.", variant: "success" });
      router.refresh();
    } catch {
      setStatus({
        message: "We couldn't update your profile. Try again.",
        variant: "error",
      });
    }
  });

  return (
    <form noValidate onSubmit={updateProfile} className="space-y-4">
      <FormField
        label="Full name"
        autoComplete="name"
        maxLength={80}
        required
        {...form.register("name")}
        error={form.formState.errors.name?.message}
      />
      {status ? (
        <FormStatus variant={status.variant}>{status.message}</FormStatus>
      ) : null}
      <button
        type="submit"
        disabled={form.formState.isSubmitting}
        className={submitButtonClass}
      >
        {form.formState.isSubmitting ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [status, setStatus] = useState<Status | null>(null);
  const form = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const changePassword = form.handleSubmit(
    async ({ currentPassword, newPassword }) => {
      setStatus(null);
      try {
        const { error } = await authClient.changePassword({
          currentPassword,
          newPassword,
          revokeOtherSessions: true,
        });
        if (error) {
          setStatus({
            message: getAuthErrorMessage(
              error,
              "We couldn't change your password. Check your current password and try again.",
            ),
            variant: "error",
          });
          return;
        }
        form.reset();
        setStatus({
          message: "Your password was changed. Other sessions were signed out.",
          variant: "success",
        });
      } catch {
        setStatus({
          message: "We couldn't change your password. Try again.",
          variant: "error",
        });
      }
    },
  );

  return (
    <form noValidate onSubmit={changePassword} className="space-y-4">
      <FormField
        label="Current password"
        type="password"
        autoComplete="current-password"
        required
        {...form.register("currentPassword")}
        error={form.formState.errors.currentPassword?.message}
      />
      <FormField
        label="New password"
        type="password"
        autoComplete="new-password"
        minLength={12}
        maxLength={128}
        required
        {...form.register("newPassword")}
        error={form.formState.errors.newPassword?.message}
      />
      <FormField
        label="Confirm new password"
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
        disabled={form.formState.isSubmitting}
        className={submitButtonClass}
      >
        {form.formState.isSubmitting ? "Updating…" : "Change password"}
      </button>
    </form>
  );
}

export function SignOutButton() {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signOut = async () => {
    setIsSigningOut(true);
    setError(null);
    try {
      const { error: signOutError } = await authClient.signOut({
        fetchOptions: {
          onSuccess: () => router.replace("/login"),
        },
      });
      if (signOutError) {
        setError("We couldn't sign you out. Try again.");
        return;
      }
    } catch {
      setError("We couldn't sign you out. Try again.");
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="space-y-2">
      {error ? <FormStatus>{error}</FormStatus> : null}
      <button
        type="button"
        onClick={signOut}
        disabled={isSigningOut}
        className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
      >
        {isSigningOut ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );
}

export function SessionManager({
  sessions,
  currentSessionId,
}: {
  sessions: Array<{
    id: string;
    createdAt: string;
    expiresAt: string;
    userAgent: string | null;
  }>;
  currentSessionId: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [isRevoking, setIsRevoking] = useState(false);

  const revokeOtherSessions = async () => {
    setIsRevoking(true);
    setStatus(null);
    try {
      const { error } = await authClient.revokeOtherSessions();
      if (error) {
        setStatus({
          message: getAuthErrorMessage(
            error,
            "We couldn't revoke other sessions. Try again.",
          ),
          variant: "error",
        });
        return;
      }
      setStatus({
        message: "All other sessions have been signed out.",
        variant: "success",
      });
      router.refresh();
    } catch {
      setStatus({
        message: "We couldn't revoke other sessions. Try again.",
        variant: "error",
      });
    } finally {
      setIsRevoking(false);
    }
  };

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-slate-200">
        {sessions.map((session) => (
          <li key={session.id} className="py-3 first:pt-0 last:pb-0">
            <p className="text-sm font-medium text-slate-900">
              {session.id === currentSessionId
                ? "This session"
                : "Other session"}
            </p>
            <p className="mt-1 break-words text-xs leading-5 text-slate-600">
              {session.userAgent ?? "Device details unavailable"} · Signed in{" "}
              {new Date(session.createdAt).toLocaleString()}
            </p>
          </li>
        ))}
      </ul>
      {sessions.some((session) => session.id !== currentSessionId) ? (
        <button
          type="button"
          onClick={revokeOtherSessions}
          disabled={isRevoking}
          className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
        >
          {isRevoking
            ? "Signing out other sessions…"
            : "Sign out other sessions"}
        </button>
      ) : null}
      {status ? (
        <FormStatus variant={status.variant}>{status.message}</FormStatus>
      ) : null}
    </div>
  );
}
