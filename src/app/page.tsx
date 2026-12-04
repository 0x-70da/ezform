import { welcomeDescription } from "@/lib/welcome";
import Link from "next/link";
import { Suspense } from "react";
import { UserRound } from "lucide-react";
import { getSession } from "@/server/auth/session";

export default function Home() {
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#f7f8f5] text-slate-950">
      <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,_rgba(35,188,148,0.16),_transparent_58%)]" />
      <section className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8 sm:px-10 lg:px-16">
        <header
          className="flex items-center justify-between"
          aria-label="FormFlow header"
        >
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-slate-950 text-sm font-bold text-white">
              F
            </span>
            <span className="text-lg font-semibold tracking-tight">
              FormFlow
            </span>
          </div>
          <Suspense
            fallback={
              <div className="size-10 rounded-full" aria-hidden="true" />
            }
          >
            <HomeHeaderActions />
          </Suspense>
        </header>

        <div className="flex flex-1 items-center py-16">
          <div className="grid w-full items-center gap-12 lg:grid-cols-[minmax(0,1fr)_420px]">
            <div className="max-w-2xl">
              <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-emerald-700">
                Welcome to FormFlow
              </p>
              <h1 className="text-balance text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">
                Forms that feel natural.
              </h1>
              <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">
                {welcomeDescription()}
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_24px_80px_-32px_rgba(15,23,42,0.28)]">
              <div className="rounded-2xl bg-slate-950 p-7 text-white">
                <p className="text-sm text-slate-300">Foundation status</p>
                <p className="mt-3 text-2xl font-semibold">Ready to build</p>
                <div className="mt-6 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full w-1/4 rounded-full bg-emerald-400" />
                </div>
                <p className="mt-3 text-sm text-slate-400">
                  Project setup complete
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

async function HomeHeaderActions() {
  const session = await getSession();

  if (session) {
    return (
      <Link
        href="/account"
        aria-label="Account settings"
        title="Account settings"
        className="grid size-10 place-items-center rounded-full border border-slate-300 bg-white text-slate-700 transition hover:border-emerald-700 hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
      >
        <UserRound size={20} aria-hidden="true" />
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Link
        href="/login"
        className="text-sm font-medium text-slate-700 hover:text-slate-950"
      >
        Sign in
      </Link>
      <Link
        href="/register"
        className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800"
      >
        Create account
      </Link>
    </div>
  );
}
