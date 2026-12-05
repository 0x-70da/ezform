import { describe, expect, it } from "vitest";
import {
  formatInvitationCount,
  formatMemberCount,
  formatRole,
  getDashboardVisibility,
} from "./dashboard-access";

describe("dashboard role visibility", () => {
  it("gives owners every action", () => {
    expect(getDashboardVisibility("OWNER")).toEqual({
      canInviteMembers: true,
      canSeePendingInvitations: true,
      canManageWorkspaceSettings: true,
      canTransferOwnership: true,
      canCreateWorkspace: true,
    });
  });

  it("lets admins invite members but not manage owner-only settings", () => {
    expect(getDashboardVisibility("ADMIN")).toEqual({
      canInviteMembers: true,
      canSeePendingInvitations: true,
      canManageWorkspaceSettings: false,
      canTransferOwnership: false,
      canCreateWorkspace: false,
    });
  });

  it.each(["EDITOR", "VIEWER"] as const)(
    "hides administrative actions from %s",
    (role) => {
      expect(getDashboardVisibility(role)).toEqual({
        canInviteMembers: false,
        canSeePendingInvitations: false,
        canManageWorkspaceSettings: false,
        canTransferOwnership: false,
        canCreateWorkspace: false,
      });
    },
  );
});

describe("dashboard formatting helpers", () => {
  it("formats roles and counts", () => {
    expect(formatRole("OWNER")).toBe("owner");
    expect(formatMemberCount(0)).toBe("0 members");
    expect(formatMemberCount(1)).toBe("1 member");
    expect(formatMemberCount(4)).toBe("4 members");
    expect(formatInvitationCount(1)).toBe("1 pending invitation");
    expect(formatInvitationCount(3)).toBe("3 pending invitations");
  });
});
