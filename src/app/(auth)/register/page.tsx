import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const instant = false;

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your account"
      description="Start building your forms with FormFlow."
    >
      <RegisterForm />
    </AuthShell>
  );
}
