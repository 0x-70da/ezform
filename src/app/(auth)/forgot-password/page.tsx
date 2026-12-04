import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const instant = false;

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      description="Enter your email address and we'll send reset instructions if an account exists."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
