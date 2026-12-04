import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const instant = false;

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string }>;
};

export default function ResetPasswordPage(props: ResetPasswordPageProps) {
  return (
    <AuthShell
      title="Choose a new password"
      description="Choose a strong password that you don't use elsewhere."
    >
      <Suspense
        fallback={<p className="text-sm text-slate-600">Loading reset form…</p>}
      >
        <ResetPasswordContent {...props} />
      </Suspense>
    </AuthShell>
  );
}

async function ResetPasswordContent({ searchParams }: ResetPasswordPageProps) {
  const { token } = await searchParams;
  return <ResetPasswordForm token={token} />;
}
