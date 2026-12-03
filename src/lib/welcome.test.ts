import { describe, expect, it } from "vitest";
import { welcomeDescription } from "./welcome";

describe("welcomeDescription", () => {
  it("returns the FormFlow foundation description", () => {
    expect(welcomeDescription()).toBe(
      "A modern foundation for building, publishing, and managing interactive form experiences.",
    );
  });
});
