import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth/session";

export const instant = false;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main
          className="flex min-h-screen items-center justify-center bg-[#f7f8f5] px-5 py-12 text-slate-600"
          aria-busy="true"
        >
          <p role="status">Checking your session…</p>
        </main>
      }
    >
      <RedirectSignedInUsers>{children}</RedirectSignedInUsers>
    </Suspense>
  );
}

async function RedirectSignedInUsers({ children }: { children: ReactNode }) {
  const session = await getSession();

  if (session) {
    redirect("/dashboard");
  }

  return children;
}
