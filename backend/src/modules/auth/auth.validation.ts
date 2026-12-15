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

export type RegisterInput = z.infer<typeof registerBody>;
export type LoginInput = z.infer<typeof loginBody>;
