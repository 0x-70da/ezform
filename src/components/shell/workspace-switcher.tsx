"use client";

import Link from "next/link";
import { useTransition } from "react";
import { Check, ChevronsUpDown, Loader2, Plus } from "lucide-react";
import { switchWorkspaceAction } from "@/app/(dashboard)/workspaces/actions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { formatRole } from "@/features/dashboard/dashboard-access";
import { getInitials } from "@/lib/user";
import type { ShellWorkspace } from "./types";

export function WorkspaceSwitcher({
  memberships,
  activeWorkspaceId,
}: {
  memberships: ShellWorkspace[];
  activeWorkspaceId: string;
}) {
  const [isPending, startTransition] = useTransition();
  const active =
    memberships.find((workspace) => workspace.id === activeWorkspaceId) ??
    memberships[0];
  const canCreateWorkspace = memberships.some(
    (workspace) => workspace.role === "OWNER",
  );

  if (!active) {
    return null;
  }

  const switchWorkspace = (workspaceId: string) => {
    if (workspaceId === active.id) {
      return;
    }
    startTransition(async () => {
      await switchWorkspaceAction(workspaceId);
    });
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <SidebarMenuButton
            size="lg"
            render={<DropdownMenuTrigger />}
            aria-label={`Change workspace. Current workspace: ${active.name}`}
            className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
              {getInitials(active.name)}
            </span>
            <span className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate font-semibold">{active.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {formatRole(active.role)}
              </span>
            </span>
            <ChevronsUpDown
              className="ml-auto size-4 group-data-[collapsible=icon]:hidden"
              aria-hidden="true"
            />
          </SidebarMenuButton>
          <DropdownMenuContent align="start" className="w-60">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
              {memberships.map((workspace) => {
                const isActive = workspace.id === active.id;
                return (
                  <DropdownMenuItem
                    key={workspace.id}
                    aria-current={isActive ? "true" : undefined}
                    disabled={isPending}
                    onClick={() => switchWorkspace(workspace.id)}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-medium">
                        {workspace.name}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {formatRole(workspace.role)}
                      </span>
                    </span>
                    {isActive ? (
                      <Check className="size-4" aria-hidden="true" />
                    ) : isPending ? (
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                    ) : null}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
            {canCreateWorkspace ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  render={<Link href="/workspaces#create-workspace" />}
                >
                  <Plus aria-hidden="true" />
                  Create workspace
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
