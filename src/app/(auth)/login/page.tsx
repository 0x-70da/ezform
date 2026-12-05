import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getInvitationCallback } from "@/lib/workspace-invitation";

export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackURL?: string }>;
}) {
  const { callbackURL } = await searchParams;
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to continue to your FormFlow account."
    >
      <LoginForm callbackURL={getInvitationCallback(callbackURL)} />
      <p className="mt-6 text-center text-sm text-slate-600">
        New to FormFlow?{" "}
        <Link
          href={
            getInvitationCallback(callbackURL).startsWith("/invitations/accept")
              ? `/register?callbackURL=${encodeURIComponent(getInvitationCallback(callbackURL))}`
              : "/register"
          }
          className="font-medium text-emerald-800 underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
