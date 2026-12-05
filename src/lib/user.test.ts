import { describe, expect, it } from "vitest";
import { getInitials, getSafeImageUrl } from "./user";

describe("user helpers", () => {
  it("derives initials from names", () => {
    expect(getInitials("Ada Lovelace")).toBe("AL");
    expect(getInitials("Grace Brewster Murray Hopper")).toBe("GH");
    expect(getInitials("Prince")).toBe("PR");
    expect(getInitials("  ")).toBe("?");
  });

  it("only accepts safe http(s) image URLs", () => {
    expect(getSafeImageUrl("https://example.test/avatar.png")).toBe(
      "https://example.test/avatar.png",
    );
    expect(getSafeImageUrl("javascript:alert(1)")).toBeNull();
    expect(
      getSafeImageUrl("https://user:pass@example.test/avatar.png"),
    ).toBeNull();
    expect(getSafeImageUrl("")).toBeNull();
    expect(getSafeImageUrl(null)).toBeNull();
  });
});
