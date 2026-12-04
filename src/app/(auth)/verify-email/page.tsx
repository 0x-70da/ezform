import { Suspense } from "react";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerificationForm } from "@/components/auth/verification-form";

export const instant = false;

type VerifyEmailPageProps = {
  searchParams: Promise<{ status?: string }>;
};

export default function VerifyEmailPage(props: VerifyEmailPageProps) {
  return (
    <Suspense
      fallback={
        <AuthShell
          title="Verify your email"
          description="Check your inbox for the verification link sent after registration."
        >
          <p className="text-sm text-slate-600">Loading verification status…</p>
        </AuthShell>
      }
    >
      <VerificationStatus {...props} />
    </Suspense>
  );
}

async function VerificationStatus({ searchParams }: VerifyEmailPageProps) {
  const { status } = await searchParams;
  const verified = status === "verified";

  return (
    <AuthShell
      title={verified ? "Email verified" : "Verify your email"}
      description={
        verified
          ? "Your email address is verified. You can now sign in."
          : "Check your inbox for the verification link sent after registration."
      }
    >
      <div className="space-y-6">
        {!verified ? <VerificationForm /> : null}
        <p className="text-center text-sm">
          <Link
            href="/login"
            className="font-medium text-emerald-800 underline-offset-4 hover:underline"
          >
            Continue to sign in
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
