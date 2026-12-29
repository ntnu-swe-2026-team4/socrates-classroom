import { z } from "zod";

export const AVATAR_COLORS = ["ink", "ochre", "moss", "vermilion", "graphite"] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];
export const AVATAR_IMAGE_VERSION_PATTERN = "[0-9a-f]{16}";
export const AvatarTokenSchema = z
  .string()
  .regex(new RegExp(`^(?:color:(?:${AVATAR_COLORS.join("|")})|image:${AVATAR_IMAGE_VERSION_PATTERN})$`));
export type AvatarToken = z.infer<typeof AvatarTokenSchema>;
export const AvatarChoiceSchema = z
  .string()
  .regex(new RegExp(`^color:(?:${AVATAR_COLORS.join("|")})$`))
  .nullable();
export type AvatarChoice = z.infer<typeof AvatarChoiceSchema>;

export function coerceAvatarOrNull(value: unknown): AvatarToken | null {
  if (value === null || value === undefined) return null;
  const parsed = AvatarTokenSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
