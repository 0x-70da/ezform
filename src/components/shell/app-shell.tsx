"use client";

import type { ReactNode } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppSidebar } from "./app-sidebar";
import { AppTopbar } from "./app-topbar";
import type { ShellUser, ShellWorkspace } from "./types";

export function AppShell({
  user,
  memberships,
  activeWorkspaceId,
  defaultSidebarOpen,
  children,
}: {
  user: ShellUser;
  memberships: ShellWorkspace[];
  activeWorkspaceId: string;
  defaultSidebarOpen: boolean;
  children: ReactNode;
}) {
  const active =
    memberships.find((workspace) => workspace.id === activeWorkspaceId) ??
    memberships[0];

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={defaultSidebarOpen}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:ring-2 focus:ring-ring focus:outline-none"
        >
          Skip to content
        </a>
        <AppSidebar
          memberships={memberships}
          activeWorkspaceId={active?.id ?? activeWorkspaceId}
        />
        <div className="relative flex w-full min-w-0 flex-1 flex-col bg-background">
          <AppTopbar user={user} workspaceName={active?.name ?? ""} />
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 px-4 py-6 sm:px-6 lg:px-8"
          >
            {children}
          </main>
        </div>
      </SidebarProvider>
    </TooltipProvider>
  );
}
