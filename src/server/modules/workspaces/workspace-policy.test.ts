import { describe, expect, it } from "vitest";
import {
  can,
  canAssignRole,
  canInviteRole,
  canManageMember,
} from "./workspace-policy";

describe("workspace role policy", () => {
  it("limits workspace creation, settings, transfer, and deletion to owners", () => {
    for (const role of ["ADMIN", "EDITOR", "VIEWER"] as const) {
      expect(can(role, "manage-settings")).toBe(false);
      expect(can(role, "transfer-ownership")).toBe(false);
      expect(can(role, "delete-workspace")).toBe(false);
    }

    expect(can("OWNER", "manage-settings")).toBe(true);
    expect(can("OWNER", "transfer-ownership")).toBe(true);
    expect(can("OWNER", "delete-workspace")).toBe(true);
  });

  it("allows admins to invite and manage only editor/viewer members", () => {
    expect(canInviteRole("ADMIN", "EDITOR")).toBe(true);
    expect(canInviteRole("ADMIN", "VIEWER")).toBe(true);
    expect(canInviteRole("ADMIN", "ADMIN")).toBe(false);
    expect(canInviteRole("ADMIN", "OWNER")).toBe(false);

    expect(canManageMember("ADMIN", "EDITOR")).toBe(true);
    expect(canManageMember("ADMIN", "VIEWER")).toBe(true);
    expect(canManageMember("ADMIN", "ADMIN")).toBe(false);
    expect(canManageMember("ADMIN", "OWNER")).toBe(false);
  });

  it("does not allow editors or viewers to administer workspace membership", () => {
    for (const role of ["EDITOR", "VIEWER"] as const) {
      expect(can(role, "invite-member")).toBe(false);
      expect(can(role, "manage-member")).toBe(false);
      expect(canInviteRole(role, "VIEWER")).toBe(false);
      expect(canManageMember(role, "VIEWER")).toBe(false);
    }
  });

  it("allows only owners to assign admin roles or manage admin members", () => {
    expect(canInviteRole("OWNER", "ADMIN")).toBe(true);
    expect(canManageMember("OWNER", "ADMIN")).toBe(true);
    expect(canAssignRole("OWNER", "EDITOR", "ADMIN")).toBe(true);
    expect(canAssignRole("ADMIN", "EDITOR", "ADMIN")).toBe(false);
    expect(canAssignRole("OWNER", "OWNER", "VIEWER")).toBe(false);
  });
});
