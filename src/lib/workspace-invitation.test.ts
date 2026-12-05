import { describe, expect, it } from "vitest";
import { getInvitationCallback } from "./workspace-invitation";

describe("invitation callback", () => {
  it("preserves only valid same-app invitation routes", () => {
    const token = "12".repeat(32);
    expect(getInvitationCallback(`/invitations/accept?token=${token}`)).toBe(
      `/invitations/accept?token=${token}`,
    );
  });

  it("rejects external URLs, unrelated paths, and malformed tokens", () => {
    expect(getInvitationCallback("https://evil.example/")).toBe("/account");
    expect(getInvitationCallback("/account?token=anything")).toBe("/account");
    expect(
      getInvitationCallback(`/invitations/accept?token=${"z".repeat(64)}`),
    ).toBe("/account");
  });
});
