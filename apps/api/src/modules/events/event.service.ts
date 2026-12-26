import mongoose from 'mongoose';
import { EventModel, type IEventDocument } from './event.model.js';
import { BookingModel } from '../bookings/booking.model.js';
import type { CreateEventInput, ListEventsQuery, UpdateEventInput } from './event.validation.js';
import type { AuthenticatedUser } from '../../middleware/auth.js';
import { assertCanManageEvent } from '../../policies/event.policy.js';
import { AppError } from '../../utils/errors.js';

function encodeCursor(id: string): string {
  return Buffer.from(id, 'utf8').toString('base64url');
}

function decodeCursor(cursor: string): string | null {
  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
    return mongoose.Types.ObjectId.isValid(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

export async function syncCompletedEvents(): Promise<number> {
  const result = await EventModel.updateMany(
    { status: 'published', endsAt: { $lte: new Date() } },
    { $set: { status: 'completed' }, $inc: { version: 1 } }
  );
  return result.modifiedCount;
}

export async function listMyEvents(user: AuthenticatedUser) {
  await syncCompletedEvents();
  return EventModel.find({ organizer: user.id }).sort({ createdAt: -1 }).lean();
}

export async function listEvents(query: ListEventsQuery, user?: AuthenticatedUser) {
  await syncCompletedEvents();
  const filter: Record<string, unknown> = {};

  if (!user || user.role === 'attendee') {
    filter.status = 'published';
  } else if (query.status) {
    filter.status = query.status;
  }

  if (query.category) {
    filter.category = query.category;
  }
  if (query.from || query.to) {
    const startsAt: Record<string, Date> = {};
    if (query.from) startsAt.$gte = query.from;
    if (query.to) startsAt.$lte = query.to;
    filter.startsAt = startsAt;
  }
  if (query.minRating !== undefined) {
    filter.averageRating = { $gte: query.minRating };
  }
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = { $regex: escaped, $options: 'i' };
    filter.$or = [{ title: regex }, { description: regex }, { category: regex }, { venue: regex }];
  }
  if (query.cursor) {
    const lastId = decodeCursor(query.cursor);
    if (!lastId) {
      throw new AppError(400, 'INVALID_CURSOR', 'Invalid pagination cursor.');
    }
    filter._id = { $gt: new mongoose.Types.ObjectId(lastId) };
  }

  const sortMap: Record<ListEventsQuery['sort'], Record<string, 1 | -1>> = {
    date: { startsAt: 1, _id: 1 },
    rating: { averageRating: -1, _id: 1 },
    popularity: { confirmedCount: -1, _id: 1 },
  };

  const items = await EventModel.find(filter)
    .sort(sortMap[query.sort])
    .limit(query.limit + 1)
    .lean();

  const hasMore = items.length > query.limit;
  const page = hasMore ? items.slice(0, query.limit) : items;
  const nextCursor = hasMore ? encodeCursor(String(page[page.length - 1]!._id)) : null;

  return { items: page, nextCursor };
}

export async function getEventById(id: string, user?: AuthenticatedUser): Promise<IEventDocument> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event id.');
  }
  await syncCompletedEvents();
  const event = await EventModel.findById(id);
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
  }
  if (event.status !== 'published' && event.status !== 'completed') {
    if (!user || user.role === 'attendee') {
      throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
    }
    if (user.role === 'organizer' && String(event.organizer) !== user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to view this event.');
    }
  }
  return event;
}

export async function createEvent(input: CreateEventInput, user: AuthenticatedUser): Promise<IEventDocument> {
  return EventModel.create({
    ...input,
    organizer: user.id,
    status: 'draft',
    version: 1,
  });
}

export async function updateEvent(
  id: string,
  input: UpdateEventInput,
  user: AuthenticatedUser,
  ifMatchVersion?: number
): Promise<IEventDocument> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event id.');
  }

  const existing = await EventModel.findById(id);
  if (!existing) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
  }
  assertCanManageEvent(user, existing);

  if (existing.status === 'completed' || existing.endsAt <= new Date()) {
    throw new AppError(409, 'EVENT_COMPLETED', 'Cannot edit a completed event.');
  }
  if (existing.startsAt <= new Date()) {
    throw new AppError(409, 'EVENT_STARTED', 'Cannot edit an event after it has started.');
  }

  const expectedVersion = ifMatchVersion ?? input.version;
  if (expectedVersion !== undefined && existing.version !== expectedVersion) {
    throw new AppError(412, 'PRECONDITION_FAILED', 'Event version is stale. Please reload and retry.');
  }

  if (input.capacity !== undefined && input.capacity < existing.confirmedCount) {
    throw new AppError(
      409,
      'CAPACITY_TOO_LOW',
      'Capacity cannot be reduced below the number of confirmed bookings.'
    );
  }

  const { version: _ignored, ...updates } = input;
  const query: Record<string, unknown> = { _id: id };
  if (expectedVersion !== undefined) {
    query.version = expectedVersion;
  }

  const updated = await EventModel.findOneAndUpdate(
    query,
    { $set: updates, $inc: { version: 1 } },
    { returnDocument: 'after', runValidators: true }
  );

  if (!updated) {
    throw new AppError(412, 'PRECONDITION_FAILED', 'Event version is stale. Please reload and retry.');
  }

  return updated;
}

export async function publishEvent(id: string, user: AuthenticatedUser): Promise<IEventDocument> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event id.');
  }
  const event = await EventModel.findById(id);
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
  }
  assertCanManageEvent(user, event);

  if (event.status !== 'draft') {
    throw new AppError(409, 'INVALID_STATUS_TRANSITION', 'Only draft events can be published.');
  }

  event.status = 'published';
  event.version += 1;
  await event.save();
  return event;
}

export async function cancelEvent(id: string, user: AuthenticatedUser): Promise<IEventDocument> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event id.');
  }

  const session = await mongoose.startSession();
  try {
    let result: IEventDocument | null = null;
    await session.withTransaction(async () => {
      const event = await EventModel.findById(id).session(session);
      if (!event) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
      }
      assertCanManageEvent(user, event);

      if (event.status === 'cancelled' || event.status === 'completed') {
        throw new AppError(409, 'INVALID_STATUS_TRANSITION', `Cannot cancel a ${event.status} event.`);
      }

      event.status = 'cancelled';
      event.confirmedCount = 0;
      event.version += 1;
      await event.save({ session });

      await BookingModel.updateMany(
        { event: event._id, status: { $in: ['confirmed', 'waitlisted'] } },
        { $set: { status: 'cancelled', cancelledAt: new Date() } },
        { session }
      );

      result = event;
    });

    if (!result) {
      throw new AppError(500, 'INTERNAL_SERVER_ERROR', 'Failed to cancel event.');
    }
    return result;
  } finally {
    await session.endSession();
  }
}

export async function deleteEvent(id: string, user: AuthenticatedUser): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event id.');
  }
  const event = await EventModel.findById(id);
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
  }
  assertCanManageEvent(user, event);
  await EventModel.deleteOne({ _id: id });
}

export async function getEventAttendees(id: string, user: AuthenticatedUser) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event id.');
  }
  const event = await EventModel.findById(id);
  if (!event) {
    throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
  }
  assertCanManageEvent(user, event);

  return BookingModel.find({
    event: event._id,
    status: { $in: ['confirmed', 'waitlisted'] },
  })
    .populate('attendee', 'name email role')
    .sort({ status: 1, waitlistSequence: 1, createdAt: 1 })
    .lean();
}
