import type { NextFunction, Request, Response } from 'express';
import {
  cancelEvent,
  createEvent,
  deleteEvent,
  getEventAttendees,
  getEventById,
  listEvents,
  listMyEvents,
  publishEvent,
  updateEvent,
} from './event.service.js';
import { listEventsQuerySchema, type CreateEventInput, type UpdateEventInput } from './event.validation.js';
import { AppError } from '../../utils/errors.js';

function parseIfMatch(header?: string): number | undefined {
  if (!header) return undefined;
  const cleaned = header.replace(/^W\//, '').replace(/"/g, '').trim();
  const num = Number(cleaned);
  return Number.isInteger(num) && num >= 1 ? num : undefined;
}

export async function listMyEventsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const items = await listMyEvents(req.user);
    res.status(200).json({ items });
  } catch (err) {
    next(err);
  }
}

export async function listEventsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = listEventsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid query parameters.', parsed.error.issues);
    }
    const result = await listEvents(parsed.data, req.user);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getEventController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const event = await getEventById(String(req.params.id), req.user);
    res.setHeader('ETag', `"${event.version}"`);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function createEventController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const event = await createEvent(req.body as CreateEventInput, req.user);
    res.setHeader('ETag', `"${event.version}"`);
    res.status(201).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function updateEventController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const ifMatch = parseIfMatch(req.header('if-match'));
    const event = await updateEvent(String(req.params.id), req.body as UpdateEventInput, req.user, ifMatch);
    res.setHeader('ETag', `"${event.version}"`);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function publishEventController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const event = await publishEvent(String(req.params.id), req.user);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function cancelEventController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const event = await cancelEvent(String(req.params.id), req.user);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function deleteEventController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    await deleteEvent(String(req.params.id), req.user);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function getEventAttendeesController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const attendees = await getEventAttendees(String(req.params.id), req.user);
    res.status(200).json({ attendees });
  } catch (err) {
    next(err);
  }
}
