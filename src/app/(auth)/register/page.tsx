import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { getInvitationCallback } from "@/lib/workspace-invitation";

export const instant = false;

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackURL?: string }>;
}) {
  const { callbackURL } = await searchParams;
  return (
    <AuthShell
      title="Create your account"
      description="Start building your forms with FormFlow."
    >
      <RegisterForm callbackURL={getInvitationCallback(callbackURL)} />
    </AuthShell>
  );
}
