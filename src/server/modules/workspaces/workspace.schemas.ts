import { z } from "zod";

export const workspaceIdSchema = z.string().uuid();

export const workspaceNameSchema = z
  .string()
  .trim()
  .min(2, "Workspace names must contain at least 2 characters.")
  .max(80, "Workspace names must be 80 characters or fewer.")
  .refine((value) => !/\p{Cc}/u.test(value), {
    message: "Workspace names cannot contain control characters.",
  });

export const workspaceInviteSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((value) => value.toLowerCase()),
  role: z.enum(["ADMIN", "EDITOR", "VIEWER"]),
});

export const workspaceMemberRoleSchema = z.enum(["ADMIN", "EDITOR", "VIEWER"]);

export const invitationTokenSchema = z
  .string()
  .regex(/^[a-f0-9]{64}$/i)
  .transform((value) => value.toLowerCase());

export const workspaceConfirmationSchema = z.object({
  workspaceId: workspaceIdSchema,
  confirmation: z.string().trim().min(1).max(80),
});

export type WorkspaceInviteInput = z.infer<typeof workspaceInviteSchema>;
