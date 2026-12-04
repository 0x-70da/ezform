import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  requestPasswordResetSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  updateProfileSchema,
} from "./auth-schemas";
import { getAuthErrorMessage } from "./auth-errors";

describe("authentication input schemas", () => {
  it("normalizes email addresses before submission", () => {
    expect(
      signInSchema.parse({
        email: "  PERSON@EXAMPLE.COM ",
        password: "example-password",
      }).email,
    ).toBe("person@example.com");
  });

  it("rejects mismatched registration and reset passwords", () => {
    const registration = signUpSchema.safeParse({
      name: "FormFlow User",
      email: "person@example.com",
      password: "a-strong-password",
      confirmPassword: "a-different-password",
    });
    const reset = resetPasswordSchema.safeParse({
      password: "a-strong-password",
      confirmPassword: "a-different-password",
    });

    expect(registration.success).toBe(false);
    expect(reset.success).toBe(false);
  });

  it("rejects invalid emails and short new passwords", () => {
    expect(
      requestPasswordResetSchema.safeParse({ email: "not-an-email" }).success,
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        password: "short",
        confirmPassword: "short",
      }).success,
    ).toBe(false);
  });

  it("accepts valid profile and password-change values", () => {
    expect(
      updateProfileSchema.safeParse({ name: "FormFlow User" }).success,
    ).toBe(true);
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "old-password",
        newPassword: "a-strong-password",
        confirmPassword: "a-strong-password",
      }).success,
    ).toBe(true);
  });
});

describe("getAuthErrorMessage", () => {
  it("maps known auth failures without exposing provider messages", () => {
    expect(
      getAuthErrorMessage(
        { code: "INVALID_EMAIL_OR_PASSWORD", message: "database details" },
        "Something went wrong.",
      ),
    ).toBe("Email or password is incorrect.");
  });

  it("uses a generic rate limit message and fallback for unknown errors", () => {
    expect(getAuthErrorMessage({ status: 429 }, "Try again.")).toMatch(
      /Too many attempts/,
    );
    expect(
      getAuthErrorMessage({ message: "internal server error" }, "Try again."),
    ).toBe("Try again.");
  });
});
