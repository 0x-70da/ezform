import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const instant = false;

export default function LoginPage() {
  return (
    <AuthShell
      title="Welcome back"
      description="Sign in to continue to your FormFlow account."
    >
      <LoginForm />
      <p className="mt-6 text-center text-sm text-slate-600">
        New to FormFlow?{" "}
        <Link
          href="/register"
          className="font-medium text-emerald-800 underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
