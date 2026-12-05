import { describe, expect, it } from "vitest";
import {
  invitationTokenSchema,
  workspaceInviteSchema,
  workspaceNameSchema,
} from "./workspace.schemas";

describe("workspace schemas", () => {
  it("trims valid workspace names and rejects unsafe or oversized values", () => {
    expect(workspaceNameSchema.parse("  Design Team  ")).toBe("Design Team");
    expect(workspaceNameSchema.safeParse(" ").success).toBe(false);
    expect(workspaceNameSchema.safeParse("x".repeat(81)).success).toBe(false);
    expect(workspaceNameSchema.safeParse("Design\nTeam").success).toBe(false);
  });

  it("normalizes invitation email and only permits non-owner invitation roles", () => {
    expect(
      workspaceInviteSchema.parse({
        email: "  Person@Example.com ",
        role: "EDITOR",
      }),
    ).toEqual({ email: "person@example.com", role: "EDITOR" });
    expect(
      workspaceInviteSchema.safeParse({
        email: "not-an-email",
        role: "VIEWER",
      }).success,
    ).toBe(false);
    expect(
      workspaceInviteSchema.safeParse({
        email: "person@example.com",
        role: "OWNER",
      }).success,
    ).toBe(false);
  });

  it("accepts only 256-bit hexadecimal invitation secrets", () => {
    const token = "ab".repeat(32);
    expect(invitationTokenSchema.parse(token)).toBe(token);
    expect(invitationTokenSchema.safeParse("ab".repeat(31)).success).toBe(
      false,
    );
    expect(invitationTokenSchema.safeParse("g".repeat(64)).success).toBe(false);
  });
});
