import { z } from 'zod';
import { emailSchema, passwordSchema } from '../../common/validation.js';

export const registerBody = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email: emailSchema,
  password: passwordSchema,
});

// Login does not apply the password policy: it must not reveal the policy or reject legacy passwords.
export const loginBody = z.strictObject({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const updateProfileBody = z.strictObject({
  name: z.string().trim().min(1).max(100),
});

// The current password is only compared, never policy-checked; the new one follows the register policy.
export const changePasswordBody = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

export type RegisterInput = z.infer<typeof registerBody>;
export type LoginInput = z.infer<typeof loginBody>;
export type UpdateProfileInput = z.infer<typeof updateProfileBody>;
export type ChangePasswordInput = z.infer<typeof changePasswordBody>;
