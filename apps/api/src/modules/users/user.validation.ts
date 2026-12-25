import { z } from 'zod';

export const updateUserRoleSchema = z.object({
  role: z.enum(['admin', 'organizer', 'attendee']),
});

export const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email is required').max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  role: z.enum(['admin', 'organizer', 'attendee']),
});

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type AdminCreateUserInput = z.infer<typeof adminCreateUserSchema>;
