import { z } from 'zod';

const eventStatusSchema = z.enum(['draft', 'published', 'completed', 'cancelled']);

export const createEventSchema = z
  .object({
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().min(1).max(5000),
    category: z.string().trim().min(1).max(64),
    venue: z.string().trim().min(1).max(200),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    capacity: z.number().int().min(1),
  })
  .refine((d) => d.endsAt > d.startsAt, {
    message: 'endsAt must be after startsAt',
    path: ['endsAt'],
  });

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().min(1).max(5000).optional(),
    category: z.string().trim().min(1).max(64).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    startsAt: z.coerce.date().optional(),
    endsAt: z.coerce.date().optional(),
    capacity: z.number().int().min(1).optional(),
    version: z.number().int().min(1).optional(),
  })
  .refine(
    (d) => {
      if (d.startsAt && d.endsAt) {
        return d.endsAt > d.startsAt;
      }
      return true;
    },
    { message: 'endsAt must be after startsAt', path: ['endsAt'] }
  );

export const listEventsQuerySchema = z.object({
  category: z.string().trim().optional(),
  status: eventStatusSchema.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  q: z.string().trim().max(200).optional(),
  sort: z.enum(['date', 'rating', 'popularity']).default('date'),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  cursor: z.string().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
