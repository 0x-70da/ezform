"use client";

import Link from "next/link";
import { useTransition } from "react";
import { LogOut, UserRound, UsersRound } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { getInitials, getSafeImageUrl } from "@/lib/user";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ShellUser } from "./types";

export function UserMenu({ user }: { user: ShellUser }) {
  const [isPending, startTransition] = useTransition();
  const imageUrl = getSafeImageUrl(user.image);

  const signOut = () => {
    startTransition(async () => {
      await authClient.signOut();
      window.location.replace("/");
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="size-11 rounded-full"
            aria-label={`Open user menu for ${user.name}`}
          />
        }
      >
        <Avatar className="size-8">
          {imageUrl ? (
            <AvatarImage src={imageUrl} alt="" referrerPolicy="no-referrer" />
          ) : null}
          <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block truncate text-sm font-medium">
              {user.name}
            </span>
            <span className="block truncate text-xs font-normal text-muted-foreground">
              {user.email}
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem render={<Link href="/account" />}>
          <UserRound aria-hidden="true" />
          Account settings
        </DropdownMenuItem>
        <DropdownMenuItem render={<Link href="/workspaces" />}>
          <UsersRound aria-hidden="true" />
          Workspaces
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={isPending}
          onClick={signOut}
        >
          <LogOut aria-hidden="true" />
          {isPending ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
