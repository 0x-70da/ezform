import { describe, expect, it } from "vitest";
import {
  footerNavItems,
  getActiveNavItem,
  isNavItemActive,
  primaryNavItems,
  type NavItem,
} from "./nav-items";

function item(href: string, match: NavItem["match"]): NavItem {
  return { href, label: href, icon: primaryNavItems[0]!.icon, match };
}

describe("navigation active matching", () => {
  it("matches exact routes only at the exact path", () => {
    const dashboard = item("/dashboard", "exact");
    expect(isNavItemActive(dashboard, "/dashboard")).toBe(true);
    expect(isNavItemActive(dashboard, "/dashboard/anything")).toBe(false);
    expect(isNavItemActive(dashboard, "/dashboards")).toBe(false);
  });

  it("matches workspace descendants without matching lookalikes", () => {
    const workspaces = item("/workspaces", "prefix");
    expect(isNavItemActive(workspaces, "/workspaces")).toBe(true);
    expect(isNavItemActive(workspaces, "/workspaces/abc")).toBe(true);
    expect(isNavItemActive(workspaces, "/workspaces/abc/settings")).toBe(true);
    expect(isNavItemActive(workspaces, "/workspaces-archive")).toBe(false);
  });

  it("matches the forms list and its detail routes", () => {
    const forms = primaryNavItems.find((navItem) => navItem.href === "/forms");
    expect(forms).toBeDefined();
    expect(isNavItemActive(forms!, "/forms")).toBe(true);
    expect(isNavItemActive(forms!, "/forms/9e2a")).toBe(true);
    expect(isNavItemActive(forms!, "/forms-archive")).toBe(false);
  });

  it("does not mark unrelated paths active", () => {
    const account = item("/account", "exact");
    expect(isNavItemActive(account, "/")).toBe(false);
    expect(isNavItemActive(account, "/accounting")).toBe(false);
  });

  it("groups primary navigation first and account in the footer", () => {
    expect(primaryNavItems.map((navItem) => navItem.label)).toEqual([
      "Dashboard",
      "Forms",
      "Workspaces",
    ]);
    expect(footerNavItems.map((navItem) => navItem.label)).toEqual([
      "Account",
    ]);
  });

  it("resolves the active label across primary and footer items", () => {
    expect(getActiveNavItem("/dashboard")?.label).toBe("Dashboard");
    expect(getActiveNavItem("/forms/abc/builder")?.label).toBe("Forms");
    expect(getActiveNavItem("/account")?.label).toBe("Account");
    expect(getActiveNavItem("/unknown")).toBeUndefined();
  });
});
