import { describe, expect, it } from "vitest";
import { canManageForm, type FormCapability } from "./forms-policy";

const capabilities: FormCapability[] = [
  "list",
  "view",
  "create",
  "update",
  "duplicate",
  "archive",
  "restore",
  "delete",
];

describe("forms role policy", () => {
  it("grants every lifecycle operation only to owners and admins", () => {
    for (const role of ["OWNER", "ADMIN"] as const) {
      for (const capability of capabilities)
        expect(canManageForm(role, capability)).toBe(true);
    }
    for (const role of ["EDITOR", "VIEWER"] as const) {
      for (const capability of ["archive", "restore", "delete"] as const)
        expect(canManageForm(role, capability)).toBe(false);
    }
  });

  it("limits editors and viewers to their documented form operations", () => {
    for (const capability of [
      "list",
      "view",
      "create",
      "update",
      "duplicate",
    ] as const) {
      expect(canManageForm("EDITOR", capability)).toBe(true);
      expect(canManageForm("VIEWER", capability)).toBe(
        capability === "list" || capability === "view",
      );
    }
  });
});
