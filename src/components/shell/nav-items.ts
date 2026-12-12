import {
  LayoutDashboard,
  FileText,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  match: "exact" | "prefix";
};

export const primaryNavItems: readonly NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    match: "exact",
  },
  { href: "/forms", label: "Forms", icon: FileText, match: "prefix" },
  {
    href: "/workspaces",
    label: "Workspaces",
    icon: UsersRound,
    match: "prefix",
  },
];

export const footerNavItems: readonly NavItem[] = [
  {
    href: "/account",
    label: "Account",
    icon: UserRound,
    match: "exact",
  },
];

export const allNavItems: readonly NavItem[] = [
  ...primaryNavItems,
  ...footerNavItems,
];

export function isNavItemActive(item: NavItem, pathname: string): boolean {
  if (item.match === "exact") {
    return pathname === item.href;
  }

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function getActiveNavItem(pathname: string): NavItem | undefined {
  return allNavItems.find((item) => isNavItemActive(item, pathname));
}
