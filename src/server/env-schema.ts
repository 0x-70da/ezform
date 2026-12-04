import { z } from "zod";

const postgresUrl = z
  .string()
  .trim()
  .url("DATABASE_URL must be a PostgreSQL connection URL.")
  .refine((value) => {
    const url = new URL(value);
    return (
      (url.protocol === "postgres:" || url.protocol === "postgresql:") &&
      url.hostname.length > 0 &&
      url.pathname.length > 1
    );
  }, "DATABASE_URL must use postgres:// or postgresql:// and include a database name.");

const appUrl = z
  .string()
  .trim()
  .url("BETTER_AUTH_URL must be a valid absolute URL.")
  .refine((value) => {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password
    );
  }, "BETTER_AUTH_URL must use http:// or https:// and must not contain credentials.");

const booleanFromEnvironment = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

export const serverEnvSchema = z
  .object({
    DATABASE_URL: postgresUrl,
    BETTER_AUTH_URL: appUrl,
    BETTER_AUTH_SECRET: z
      .string()
      .min(32, "BETTER_AUTH_SECRET must be at least 32 characters."),
    BETTER_AUTH_TRUSTED_ORIGINS: z
      .string()
      .optional()
      .default("")
      .transform((value) =>
        value
          .split(",")
          .map((origin) => origin.trim())
          .filter(Boolean),
      )
      .pipe(
        z.array(
          z
            .string()
            .url("BETTER_AUTH_TRUSTED_ORIGINS must contain absolute URLs.")
            .refine((value) => {
              const url = new URL(value);
              return (
                (url.protocol === "http:" || url.protocol === "https:") &&
                !url.username &&
                !url.password
              );
            }, "Trusted origins must use http:// or https:// and must not contain credentials."),
        ),
      ),
    RESEND_API_KEY: z.string().trim().min(1).optional(),
    EMAIL_FROM: z
      .string()
      .trim()
      .min(1)
      .max(255)
      .refine((value) => !/[\r\n]/.test(value), "EMAIL_FROM is invalid.")
      .optional(),
    AUTH_EMAIL_TEST_MODE: booleanFromEnvironment,
    AUTH_TEST_EMAIL_SECRET: z.string().min(16).optional(),
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    NEXT_PHASE: z.string().optional(),
  })
  .superRefine((value, context) => {
    const isProductionBuild =
      value.NODE_ENV === "production" &&
      value.NEXT_PHASE === "phase-production-build";

    if (value.NODE_ENV === "production" && !isProductionBuild) {
      if (new URL(value.BETTER_AUTH_URL).protocol !== "https:") {
        context.addIssue({
          code: "custom",
          path: ["BETTER_AUTH_URL"],
          message: "BETTER_AUTH_URL must use HTTPS in production.",
        });
      }

      if (value.AUTH_EMAIL_TEST_MODE) {
        context.addIssue({
          code: "custom",
          path: ["AUTH_EMAIL_TEST_MODE"],
          message: "The test email sink cannot be enabled in production.",
        });
      } else if (!value.RESEND_API_KEY || !value.EMAIL_FROM) {
        context.addIssue({
          code: "custom",
          path: ["RESEND_API_KEY"],
          message:
            "Production email delivery requires RESEND_API_KEY and EMAIL_FROM.",
        });
      }
    }

    if (value.AUTH_EMAIL_TEST_MODE && !value.AUTH_TEST_EMAIL_SECRET) {
      context.addIssue({
        code: "custom",
        path: ["AUTH_TEST_EMAIL_SECRET"],
        message:
          "AUTH_TEST_EMAIL_SECRET is required when the test email sink is enabled.",
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(
  source: Record<string, string | undefined>,
): ServerEnv {
  return serverEnvSchema.parse(source);
}
