export function WelcomeHeader({
  name,
  workspaceName,
}: {
  name: string;
  workspaceName: string;
}) {
  const firstName = name.trim().split(/\s+/)[0] || "there";

  return (
    <header>
      <p className="text-sm font-semibold text-primary">Dashboard</p>
      <h1 className="mt-1 text-balance text-3xl font-semibold tracking-tight">
        Welcome back, {firstName}
      </h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
        You are working in{" "}
        <span className="font-medium text-foreground">{workspaceName}</span>.
        Manage your workspace, team, and account from one place.
      </p>
    </header>
  );
}
