import { z } from 'zod';
import { passwordSchema } from '../auth/auth.validation.js';

export const updateUserRoleSchema = z.object({
  role: z.enum(['admin', 'organizer', 'attendee']),
});

export const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email is required').max(254),
  password: passwordSchema,
  role: z.enum(['admin', 'organizer', 'attendee']),
});

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type AdminCreateUserInput = z.infer<typeof adminCreateUserSchema>;
