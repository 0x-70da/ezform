"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ComponentProps } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import { changePasswordSchema, updateProfileSchema } from "@/lib/auth-schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Status = { message: string; variant: "error" | "success" };

function Field({
  id,
  label,
  error,
  ...props
}: ComponentProps<typeof Input> & {
  id: string;
  label: string;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function StatusMessage({
  variant,
  children,
}: {
  variant: Status["variant"];
  children: string;
}) {
  return (
    <p
      role="status"
      className={
        variant === "error"
          ? "rounded-lg border border-destructive/20 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          : "rounded-lg border border-primary/20 bg-accent px-3.5 py-3 text-sm text-accent-foreground"
      }
    >
      {children}
    </p>
  );
}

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
    <form
      method="post"
      noValidate
      onSubmit={updateProfile}
      className="space-y-4"
    >
      <Field
        id="profile-name"
        label="Full name"
        autoComplete="name"
        maxLength={80}
        required
        error={form.formState.errors.name?.message}
        {...form.register("name")}
      />
      {status ? (
        <StatusMessage variant={status.variant}>{status.message}</StatusMessage>
      ) : null}
      <Button type="submit" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "Saving…" : "Save profile"}
      </Button>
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
    <form
      method="post"
      noValidate
      onSubmit={changePassword}
      className="space-y-4"
    >
      <Field
        id="current-password"
        label="Current password"
        type="password"
        autoComplete="current-password"
        required
        error={form.formState.errors.currentPassword?.message}
        {...form.register("currentPassword")}
      />
      <Field
        id="new-password"
        label="New password"
        type="password"
        autoComplete="new-password"
        minLength={12}
        maxLength={128}
        required
        error={form.formState.errors.newPassword?.message}
        {...form.register("newPassword")}
      />
      <Field
        id="confirm-new-password"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        required
        error={form.formState.errors.confirmPassword?.message}
        {...form.register("confirmPassword")}
      />
      {status ? (
        <StatusMessage variant={status.variant}>{status.message}</StatusMessage>
      ) : null}
      <Button type="submit" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "Updating…" : "Change password"}
      </Button>
    </form>
  );
}

export function SignOutButton() {
  const [isReady, setIsReady] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setIsReady(true), []);

  const signOut = async () => {
    setIsSigningOut(true);
    setError(null);
    try {
      const { error: signOutError } = await authClient.signOut();
      if (signOutError) {
        setError("We couldn't sign you out. Try again.");
        return;
      }
      window.location.replace("/login");
    } catch {
      setError("We couldn't sign you out. Try again.");
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="space-y-2">
      {error ? <StatusMessage variant="error">{error}</StatusMessage> : null}
      <Button
        type="button"
        variant="outline"
        onClick={signOut}
        disabled={!isReady || isSigningOut}
      >
        {isSigningOut ? "Signing out…" : "Sign out"}
      </Button>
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
      <ul className="divide-y divide-border">
        {sessions.map((session) => (
          <li key={session.id} className="py-3 first:pt-0 last:pb-0">
            <p className="text-sm font-medium text-foreground">
              {session.id === currentSessionId
                ? "This session"
                : "Other session"}
            </p>
            <p className="mt-1 break-words text-xs leading-5 text-muted-foreground">
              {session.userAgent ?? "Device details unavailable"} · Signed in{" "}
              {new Intl.DateTimeFormat("en-US", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "UTC",
              }).format(new Date(session.createdAt))}{" "}
              UTC
            </p>
          </li>
        ))}
      </ul>
      {sessions.some((session) => session.id !== currentSessionId) ? (
        <Button
          type="button"
          variant="outline"
          onClick={revokeOtherSessions}
          disabled={isRevoking}
        >
          {isRevoking
            ? "Signing out other sessions…"
            : "Sign out other sessions"}
        </Button>
      ) : null}
      {status ? (
        <StatusMessage variant={status.variant}>{status.message}</StatusMessage>
      ) : null}
    </div>
  );
}
