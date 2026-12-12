"use client";

import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { getActiveNavItem } from "./nav-items";
import { ThemeToggle } from "./theme-toggle";
import type { ShellUser } from "./types";
import { UserMenu } from "./user-menu";

export function AppTopbar({
  user,
  workspaceName,
}: {
  user: ShellUser;
  workspaceName: string;
}) {
  const pathname = usePathname();
  const activeItem = getActiveNavItem(pathname);

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80 sm:gap-3 sm:px-6">
      <SidebarTrigger className="size-11" aria-label="Toggle navigation" />
      <Separator orientation="vertical" className="h-6" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">
          <span className="text-muted-foreground">{workspaceName}</span>
          <span aria-hidden="true" className="mx-2 text-muted-foreground/60">
            /
          </span>
          <span className="font-semibold">
            {activeItem?.label ?? "Dashboard"}
          </span>
        </p>
      </div>
      <ThemeToggle />
      <span className="hidden max-w-40 truncate text-sm font-medium md:inline">
        {user.name}
      </span>
      <UserMenu user={user} />
    </header>
  );
}
